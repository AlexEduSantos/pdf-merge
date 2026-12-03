# Gerador de Boletim Oficial — Telêmaco Borba

Aplicação desktop **100% offline** desenvolvida em **Electron + React + TypeScript** para automatizar a diagramação, conferência e publicação do **Boletim Oficial do Município de Telêmaco Borba (PR)**.

O aplicativo substitui a diagramação manual em ferramentas pesadas de editoração por um fluxo dedicado: importa atos oficiais em PDF de múltiplas secretarias, higieniza assinaturas digitais e arquivos escaneados via Ghostscript embarcado, gera capa, cabeçalho vetorial e sumário dinâmico com paginação em duas passadas (*Two-Pass*), exibe pré-visualização interativa ao vivo e exporta o Boletim final pronto para o portal ou impressão.

---

## Principais Funcionalidades

### Tela Inicial & Produtividade
- **Tela de Início (Claro e Escuro):** criação rápida de **Nova Edição Ordinária** (com sugestão sequencial automática) ou **Nova Edição Complementar**, abertura de projetos `.bo`, lista de **Edições Recentes** com contagem de atos/páginas e ação **Usar como base** (reaproveita ordem de órgãos e estrutura sem trazer os PDFs antigos), dropzone para arrastar `.bo` e barra inferior de integridade do ambiente.
- **Recuperação de Sessão (Auto-save):** gravação silenciosa em `%APPDATA%\pdf-merge\recovery\autosave.bo` a cada 5 segundos de inatividade quando há alterações pendentes, oferecendo restauração em caso de fechamento inesperado.
- **Memorização de Pastas:** lembra automaticamente a última pasta utilizada ao importar PDFs, abrir/salvar projetos `.bo` e exportar o Boletim final (`preferences.json` com escrita atômica).
- **Layout Alternável e Temas:** escolha da posição dos painéis no menu **Exibir** (*Ferramentas à Esquerda / Preview à Direita* ou vice-versa) e seletor de tema (**Claro**, **Escuro** ou **Sistema**), ambos persistidos localmente.

### Diagramação & Controle Editorial
- **Estrutura Configurável:** opção de incluir ou omitir **Capa** (Página 1 sem numeração impressa) e **Sumário dinâmico**, além de modo **Complementar** (`Edição nº XXXX - Complementar` na capa e nos cabeçalhos internos).
- **Fila de Atos Oficiais:** importação múltipla por diálogo ou *Drag & Drop*, reordenação manual com `@dnd-kit`, ordenação automática pela hierarquia personalizável de **Categorias/Órgãos**, edição de título e ementa, substituição de PDF preservando metadados, detecção/relocação de arquivos ausentes e histórico **Desfazer/Refazer** (`Ctrl+Z` / `Ctrl+Y`).
- **Pré-visualização Interativa (`pdfjs-dist`):** renderização local sem acesso à rede, âncoras rápidas (*Capa*, *Sumário*, *1º Ato*), salto direto para a página inicial ao clicar em um ato na fila, navegação por campo digitável ou roda do mouse, zoom com ajuste à tela e **Guias de Margem e Cabeçalho** sobrepostas.
- **Templates e Geometria Editáveis:** ajuste visual de margens, cabeçalho, capa, sumário e substituição dos templates vetoriais (`capa-template.pdf` e `cabecalho-template.pdf`) diretamente pelo menu **Editar → Configurações de Layout e Templates**.

### Pipeline de Exportação & Confiabilidade
- **Três Perfis de Exportação (canceláveis em tempo real):**
  - **Web / 150 DPI (`web`):** otimizado via Ghostscript (`/ebook`) para publicação no portal municipal.
  - **Alta Compressão · ≤ 15 MB (`compact`):** escada progressiva via Ghostscript (`130 → 100 → 80 → 65 → 50 DPI`, `JPEGQ` regressivo e deduplicação de imagens) garantindo que o PDF final nunca ultrapasse **15 MB**.
  - **Impressão / 300 DPI (`print`):** alta resolução (`/printer`) para acervo físico e gráfica.
- **Formato Portátil `.bo`:** pacote ZIP autocontido com `manifest.json` (`schemaVersion: 1`) e pasta `assets/<uuid>.pdf`, garantindo isolamento contra arquivos movidos/excluídos no Windows Explorer, escrita atômica (`writeFileAtomic`), abertura por duplo clique no Windows (`SingleInstanceLock` + associação `.bo`) e retrocompatibilidade com projetos legados `.boletim.json`.
- **Suporte e Diagnóstico Offline:** verificação de integridade (Ghostscript, templates e configuração), logs rotativos em `%APPDATA%\pdf-merge\logs\` (5 MB × 3 arquivos) e exportação de **Pacote de Diagnóstico (`.zip`)** na Área de Trabalho contendo logs, informações do sistema e apenas o `manifest.json` (sem incluir PDFs sigilosos).

---

## Pipeline de Processamento PDF

1. **Etapa 1 — Sanitização e Achatamento (`src/main/pdf/sanitizer.ts`):** normaliza PDFs externos via Ghostscript (`gswin64c.exe` em processo filho assíncrono com `AbortSignal`), preservando selos visuais de assinaturas digitais (ICP-Brasil/Gov.br), formulários e páginas escaneadas.
2. **Etapa 2 — Composição Geométrica Two-Pass (`src/main/pdf/composer.ts`, `tocBuilder.ts`, `geometry.ts`):**
   - Calcula o layout em duas passadas para descobrir quantas páginas o Sumário ocupa antes de numerar os atos.
   - Enquadra cada página original em A4 Retrato (`595,28 × 841,89 pt`) respeitando a área útil abaixo do cabeçalho, sem distorção ou rotação forçada.
   - Sobrepõe o cabeçalho vetorial (`cabecalho-template.pdf`), o subtítulo da edição e a numeração sequencial.
3. **Etapa 3 — Otimização e Escrita Atômica (`src/main/pdf/optimizer.ts`, `atomicWrite.ts`):** aplica o perfil selecionado (`web`, `compact` ≤ 15 MB ou `print`) e move o resultado atomicamente para o destino final.

---

## Formato de Projeto `.bo`

Cada arquivo `.bo` salvo pelo aplicativo é um pacote ZIP padrão contendo:

```text
edicao_2001.bo (ZIP)
├── manifest.json          # Metadados da edição, ordem de categorias e índice de atos (schemaVersion: 1)
└── assets/
    ├── <uuid-ato-1>.pdf   # Cópia isolada de cada PDF importado
    └── <uuid-ato-2>.pdf
```

Ao abrir um projeto `.bo`, os anexos são extraídos para uma sessão temporária isolada (`%TEMP%\boletim-session-<id>\assets`), limpa automaticamente no encerramento normal do aplicativo.

---

## Stack Tecnológica

- **Desktop / Build:** Electron 44, `electron-vite` 6, `electron-builder` 26, Vite 8
- **Frontend:** React 19, TypeScript 5.9, Tailwind CSS v4, Lucide React, `@dnd-kit`
- **Engine PDF:** `pdf-lib`, `@pdf-lib/fontkit`, `pdfjs-dist` 6 (worker empacotado localmente), Ghostscript 10 (`gswin64c.exe` + `gsdll64.dll`)
- **Persistência & Observabilidade:** `adm-zip`, `electron-log`
- **Testes & Qualidade:** Vitest 5, ESLint 9, Prettier 3

---

## Desenvolvimento

### Pré-requisitos

- **Node.js** 20+ e **npm**
- **Windows x64** (ambiente alvo; para sanitização e compressão local, mantenha `gswin64c.exe` e `gsdll64.dll` em `resources/bin/`)

### Instalação e Execução

```bash
# Instalar dependências
npm install

# Executar em modo de desenvolvimento (HMR no renderer + reload Electron)
npm run dev
```

### Scripts Disponíveis

| Comando | Descrição |
| --- | --- |
| `npm run dev` | Inicia o aplicativo em modo de desenvolvimento |
| `npm run typecheck` | Valida tipos TypeScript (`tsconfig.node.json` e `tsconfig.web.json`) |
| `npm test` | Executa a suíte de testes unitários com Vitest |
| `npm run lint` | Executa o ESLint em todo o projeto |
| `npm run format` | Formata o código com Prettier |
| `npm run build` | Executa `typecheck` + build de produção (`out/`) |
| `npm run build:unpack` | Gera build desempacotada em `dist/win-unpacked/` |
| `npm run build:win` | Gera instalador NSIS e executável portátil para Windows x64 em `dist/` |
| `npm run build:portable` | Gera apenas o executável portátil para Windows x64 em `dist/` |

### Artefatos Gerados (`npm run build:win`)

- `dist/pdf-merge-1.0.0-setup.exe` — Instalador NSIS (com associação da extensão `.bo` e atalho na Área de Trabalho)
- `dist/pdf-merge-1.0.0-portable.exe` — Executável portátil standalone (sem necessidade de instalação)
- `dist/win-unpacked/boletim-oficial.exe` — Aplicação desempacotada com recursos e Ghostscript embarcado

---

## Estrutura do Projeto

```text
.
├── assets/
│   └── templates/               # Templates vetoriais (capa-template.pdf e cabecalho-template.pdf)
├── build/                       # Ícones do aplicativo e da extensão .bo (.ico / .png)
├── resources/
│   ├── icon.png                 # Brasão oficial de Telêmaco Borba
│   └── bin/                     # Ghostscript portátil (gswin64c.exe e gsdll64.dll)
├── layout.config.json           # Coordenadas, margens e tipografia da capa, cabeçalho e sumário
├── electron-builder.yml         # Configuração de empacotamento NSIS/Portátil e associação .bo
└── src/
    ├── main/
    │   ├── index.ts             # Bootstrap Electron, SingleInstanceLock, TitleBarOverlay e ciclo de vida
    │   ├── ipc/handlers.ts      # Handlers IPC tipados (diálogos, projetos, preview, exportação, diagnóstico)
    │   ├── pdf/                 # Engine PDF (sanitizer, geometry, tocBuilder, composer, optimizer + testes)
    │   └── utils/               # Utilitários (boPackage, atomicWrite, pathGuard, userPrefs, logger, ghostscript)
    ├── preload/
    │   └── index.ts             # Bridge segura (contextIsolation: true, sandbox: true) → window.boletimApi
    ├── shared/
    │   └── types/boletim.ts     # Contratos compartilhados de metadados, manifest .bo e canais IPC
    └── renderer/src/
        ├── App.tsx              # Estado principal, alternância Tela Inicial ↔ Editor e atalhos globais
        ├── components/          # WelcomeScreen, TopMenuBar, DocumentQueue, DocumentCard, LivePreview, AppModals...
        └── utils/boletimUtils.ts
```

---

## Atalhos de Teclado

| Atalho | Ação |
| --- | --- |
| `Ctrl+N` | Nova Edição Ordinária |
| `Ctrl+O` | Abrir Projeto (`.bo` ou `.boletim.json`) |
| `Ctrl+S` / `Ctrl+Shift+S` | Salvar Projeto / Salvar Como... |
| `Ctrl+I` | Adicionar PDFs à Fila |
| `Ctrl+E` | Exportar Boletim (Web / 150 DPI) |
| `Ctrl+Shift+E` | Exportar Boletim (Impressão / 300 DPI) |
| `Ctrl+Z` / `Ctrl+Y` | Desfazer / Refazer alteração na fila |
| `Ctrl+1` / `Ctrl+2` / `Ctrl+3` | Ir para Capa / Sumário / Primeiro Ato Oficial |
| `Ctrl++` / `Ctrl+-` / `Ctrl+0` | Aumentar Zoom / Diminuir Zoom / Ajustar à Tela |
| `F5` | Atualizar pré-visualização |

---

## Licença e Uso

Software de uso interno desenvolvido para a **Prefeitura Municipal de Telêmaco Borba — Paraná**.
