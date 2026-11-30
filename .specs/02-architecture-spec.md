# 02 - Especificação de Arquitetura Técnica

## 1. Stack Tecnológica
- **Runtime Desktop:** Electron (última versão LTS) estruturado com `electron-vite`.
- **Frontend (Renderer Process):** React 18+, TypeScript (strict mode), Tailwind CSS, Lucide Icons, `@dnd-kit/core` + `@dnd-kit/sortable`.
- **Visualização de PDF na UI:** `pdfjs-dist` (worker local, sem CDN).
- **Motor de Composição PDF (Main Process - Node.js):** `pdf-lib` + `@pdf-lib/fontkit`.
- **Motor de Sanitização e Compressão (Binário Embarcado):** Ghostscript (`gswin64c.exe`) empacotado em `resources/bin/` via `electron-builder` (`extraResources`).

## 2. Segurança e Isolamento (Electron IPC)
- `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`.
- Toda comunicação entre React e Node.js ocorre exclusivamente via canais tipados no `preload.ts`:
  - `dialog:openPdfFiles` -> Retorna lista de caminhos e metadados iniciais (`pageCount`, `sanitizedTitle`).
  - `dialog:replacePdfFile` -> Seleciona novo arquivo para substituir item existente.
  - `project:save` / `project:load` -> Serializa/desserializa `.boletim.json`.
  - `pdf:generatePreview` -> Gera buffer de página única ou documento temporário para visualização rápida.
  - `pdf:exportFinal` -> Executa pipeline completo de montagem + compressão Ghostscript com barra de progresso via evento `pdf:exportProgress`.

## 3. Pipeline de Processamento de PDFs (Solução para Escaneados e Assinados)
Muitos arquivos oriundos de secretarias possuem assinaturas digitais (ICP-Brasil/Gov.br), camadas complexas, criptografia de permissão ou imagens escaneadas de alta resolução. O fluxo obrigatório no `Main Process` antes da montagem é:

1. **Etapa 1 — Sanitização e Achatamento (Ghostscript Pre-pass):**
   - Cada PDF de entrada passa por normalização via Ghostscript (`-dNOPAUSE -dBATCH -sDEVICE=pdfwrite -dCompatibilityLevel=1.4`) para:
     - Remover restrições de leitura/cópia que bloqueiam `pdf-lib`.
     - Achatar anotações e selos visuais de assinaturas digitais sem perda visual.
     - Normalizar `CropBox` e `MediaBox`.
2. **Etapa 2 — Composição Geométrica e Tipográfica (`pdf-lib`):**
   - Cria documento A4 Retrato (`595.28 x 841.89 pt`).
   - Renderiza Capa (Página 1, sem número) quando `includeCover` estiver habilitado.
   - Quando `includeToc` estiver habilitado, calcula quantidade exata de páginas do Sumário em duas passadas (*Two-Pass Layout*) para garantir que a adição de uma 2ª página de sumário desloque corretamente o `startPage` de todos os documentos.
   - Incorpora cada página sanitizada como `PDFEmbeddedPage` aplicando escala proporcional e alinhamento `bottom-center`, sobrepondo o template vetorial do cabeçalho e textos dinâmicos.
3. **Etapa 3 — Otimização Final para Web (Ghostscript Post-pass):**
   - Aplica compressão de imagens conforme perfil escolhido (`-dPDFSETTINGS=/ebook` com downsampling bicúbico para `150 DPI` no modo Web, ou `/printer` `300 DPI` no modo Alta Qualidade), mantendo fontes e brasões vetoriais 100% nítidos.