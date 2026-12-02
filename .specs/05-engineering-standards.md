# 05 - Padrões de Engenharia, Empacotamento Proprietário (`.bo`) e Resiliência

Este documento define os padrões de qualidade de produção obrigatórios para o **Gerador de Boletim Oficial**, garantindo integridade de dados, portabilidade de projetos, observabilidade offline e experiência nativa no Windows.

---

## 1. Formato Proprietário `.bo` (Pacote Portátil via ZIP)

O arquivo de salvamento do projeto utiliza a extensão `.bo` (ex: `edicao_2001.bo`). Por baixo dos panos, trata-se de um **arquivo ZIP padrão** manipulado via `adm-zip` (no `Main Process`), tornando o rascunho 100% autocontido e portátil entre computadores da Prefeitura sem quebrar caminhos absolutos de arquivos.

### 1.1. Estrutura Interna do Pacote `.bo`

```text
edicao_2001.bo (Container ZIP)
├── manifest.json             # Metadados, ordem dos atos e versão do schema
├── assets/                   # Cópias físicas imutáveis dos PDFs anexados
│   ├── <uuid-1>.pdf
│   └── <uuid-2>.pdf
└── thumbnail.png             # Miniatura da Capa (opcional, para preview rápido)
```

### 1.2. Contrato do manifest.json

```typeScript

export interface BoManifest {
  schemaVersion: 1; // Incrementar apenas em breaking changes estruturais
  appVersion: string; // Ex: "1.0.0" (lido de app.getVersion())
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
  edition: {
    number: string;
    dateISO: string;
    dateFormatted: string;
    includeCover: boolean;
    includeToc: boolean;
    isComplementary: boolean;
  };
  documents: Array<{
    id: string; // Mesmo UUID do arquivo em assets/<id>.pdf
    originalFileName: string;
    title: string;
    description?: string;
    category: string;
    pageCount: number;
  }>;
}
```

### 1.3. Regras de Operação com adm-zip

Ao Adicionar/Substituir PDF: Copiar imediatamente o PDF original para uma pasta de sessão temporária (os.tmpdir()/boletim-session-<id>/assets/<uuid>.pdf). Dessa forma, mesmo que o usuário apague ou mova o PDF original no Windows Explorer durante a edição, o projeto não quebra.

Ao Salvar (project:save):

- Instanciar new AdmZip().
- Adicionar manifest.json serializado (Buffer.from(JSON.stringify(manifest, null, 2), 'utf-8')).
- Adicionar todos os PDFs ativos da sessão para dentro da pasta virtual assets/ no ZIP usando zip.addLocalFile(tempPdfPath, 'assets', ${doc.id}.pdf).
- Gravar em disco utilizando Escrita Atômica (Seção 2.1).

Ao Abrir (project:load):

- Extrair o .bo para uma nova pasta limpa em os.tmpdir()/boletim-session-<id>/.
- Validar manifest.json (verificar compatibilidade de schemaVersion).
- Carregar os PDFs a partir da pasta temporária extraída.

### 1.4. Associação de Arquivo no Windows (electron-builder)

Configurar electron-builder.yml para registrar a extensão .bo no sistema operacional durante a instalação:

```yaml
win:
  target:
    - target: nsis
      arch:
        - x64
fileAssociations:
  - ext: bo
    name: BoletimOficialProject
    description: Projeto de Edição do Boletim Oficial
    icon: build/bo-file-icon.ico
    role: Editor
```

Abertura via Duplo Clique: No Main Process, inspecionar process.argv na inicialização (e no evento second-instance) procurando argumentos terminados em .bo (ignorando flags --) e disparar o carregamento automático via IPC para o Renderer.

## 2. Integridade de Dados e Recuperação de Falhas

### 2.1. Escrita Atômica (Atomic File Writes)

Nenhuma operação de salvamento (.bo) ou exportação (.pdf) deve sobrescrever o arquivo de destino diretamente.

```TypeScript
import fs from 'node:fs';
import path from 'node:path';

export function writeFileAtomic(targetPath: string, data: Buffer): void {
  const dir = path.dirname(targetPath);
  const tempPath = path.join(dir, `.${path.basename(targetPath)}.${Date.now()}.tmp`);

  const fd = fs.openSync(tempPath, 'w');
  try {
    fs.writeSync(fd, data);
    fs.fsyncSync(fd); // Força flush físico no disco antes de renomear
  } finally {
    fs.closeSync(fd);
  }

  fs.renameSync(tempPath, targetPath); // Substituição atômica no NTFS
}
```

### 2.2. Auto-Save e Crash Recovery

- Backup Automático: Sempre que o estado da edição ou da fila sofrer alteração (isDirty = true), agendar um debounce de 5 segundos para salvar uma cópia silenciosa em path.join(app.getPath('userData'), 'recovery', 'autosave.bo').
- Recuperação na Inicialização: Ao iniciar o app, verificar se autosave.bo existe. Se existir, exibir um alerta não-intrusivo perguntando se o operador deseja restaurar a sessão interrompida.
- Limpeza Normal: No fechamento limpo do aplicativo (app.on('will-quit')), remover autosave.bo e apagar as pastas temporárias de sessão (boletim-session-*) em os.tmpdir().

### 2.3. Controle de Estado Não Salvo (Dirty State)

- Manter flag isDirty sincronizada entre Renderer e Main Process.
- Exibir indicador visual no título/barra superior (edicao_2001.bo • Não salvo vs Salvo).
- Interceptar mainWindow.on('close', (e) => ...) quando isDirty === true, exibindo dialog.showMessageBoxSync com as opções: Salvar, Descartar alterações e Cancelar.

## 3. Ciclo de Vida do Processo Desktop

### 3.1. Instância Única (Single Instance Lock)

Impedir múltiplas janelas abertas simultaneamente:

```TypeScript
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
app.quit();
} else {
app.on('second-instance', (_event, commandLine) => {
if (mainWindow) {
if (mainWindow.isMinimized()) mainWindow.restore();
mainWindow.focus();
const boFilePath = commandLine.find((arg) => arg.endsWith('.bo'));
if (boFilePath) {
mainWindow.webContents.send('project:openFromOs', boFilePath);
}
}
});
}
```

### 3.2. Processamento Assíncrono e Cancelável (Ghostscript)

- Toda invocação ao gswin64c.exe deve usar child_process.spawn (nunca execSync) para não bloquear o Event Loop do Electron.

- Suportar AbortSignal: se o usuário clicar em "Cancelar Exportação", enviar child.kill('SIGTERM'), remover arquivos intermediários gerados e restaurar a UI imediatamente.

## 4. Versionamento e Ouvidoria / Diagnóstico Offline

### 4.1. Semantic Versioning (SemVer)

- Seguir estritamente MAJOR.MINOR.PATCH no package.json:
- PATCH: Correções de bugs sem alteração de fluxo ou layout.
- MINOR: Novas funcionalidades compatíveis com versões anteriores de .bo.
- MAJOR: Alterações incompatíveis no schemaVersion do .bo ou arquitetura.

### 4.2. Logs Rotativos e Pacote de Diagnóstico (Ajuda > Gerar Pacote de Suporte)

- Configurar electron-log gravando em app.getPath('logs') com rotação máxima de 5 MB por arquivo (mantendo últimos 3 arquivos).

- Capturar exceções globais (process.on('uncaughtException') e unhandledRejection) registrando stack trace completo.

- Implementar ação "Exportar Pacote de Diagnóstico (.zip)" no menu Ajuda que empacota via adm-zip na Área de Trabalho do usuário:

- Arquivos de log recentes (main.log, renderer.log).

- Arquivo system-info.json (versão do app, versão do Windows, arquitetura, caminho resolvido do Ghostscript e status dos templates PDF).

- Cópia apenas do manifest.json atual (sem os PDFs anexados, preservando sigilo de documentos não publicados).

## 5. Testes Automatizados (Vitest) e Segurança IPC

### 5.1. Cobertura de Testes Unitários (tests/)

Toda lógica matemática e de manipulação estrutural deve ser isolada em funções puras (sem imports do electron) e testada com Vitest:

geometry.test.ts: Validar cálculo bottom-center para entradas A4 Retrato, A4 Paisagem, Ofício e Carta.

tocBuilder.test.ts: Validar cálculo de paginação em duas passadas (Two-Pass) quando o sumário ocupa 1 página vs. 2+ páginas, garantindo que Capa = Pág. 1 (sem número impresso) e o primeiro ato começa na página exata.

sanitizer.test.ts: Validar sanitização de nomes de arquivo (Lei_Complementar_113-2026_FINAL.pdf -> Lei Complementar 113 2026 FINAL).

### 5.2. Hardening de Segurança IPC

contextIsolation: true, nodeIntegration: false, sandbox: true.

Validar no Main Process que todos os caminhos recebidos via ipcMain.handle possuam extensões permitidas (.pdf, .bo, .json) antes de realizar operações de leitura ou escrita em disco.
