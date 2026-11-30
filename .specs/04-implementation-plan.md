```markdown
# 04 - Plano de Implementação Incremental (Para Execução no Antigravity)

## Fase 1: Setup do Projeto e Binários Locais

- [ ] Inicializar projeto com `npm create @quick-start/electron@latest` (template `react-ts`).
- [ ] Configurar Tailwind CSS e estrutura de pastas (`src/main`, `src/preload`, `src/renderer`, `src/shared/types`).
- [ ] Configurar pasta `resources/bin/` para receber o executável portátil do Ghostscript (`gswin64c.exe` + `gsdll64.dll`) e utilitário `getGhostscriptPath()` compatível com modo `dev` e `production` (`process.resourcesPath`).
- [ ] Criar templates placeholder vetoriais em `assets/templates/` (`capa-template.pdf` e `cabecalho-template.pdf`) e arquivo `layout.config.json` com as coordenadas de texto.

## Fase 2: Motor Core de PDF (`src/main/pdf/`)

- [ ] Implementar `sanitizer.ts`: wrapper do Ghostscript para normalizar PDFs assinados/escaneados em pasta temporária (`os.tmpdir()`).
- [ ] Implementar `geometry.ts`: função pura `calculateBottomCenterPlacement()` com testes unitários cobrindo páginas A4 Retrato, Paisagem, Ofício e Carta.
- [ ] Implementar `tocBuilder.ts`: algoritmo de cálculo de paginação em duas passadas (Two-Pass) para Capa (pág. 1 sem número) + Sumário agrupado por Categoria + Atos Oficiais.
- [ ] Implementar `composer.ts` e `optimizer.ts`: montagem final com `pdf-lib` e compressão final via Ghostscript (`web` vs `print`).

## Fase 3: Camada IPC e Persistência

- [ ] Definir contratos TypeScript compartilhados em `src/shared/types/boletim.ts`.
- [ ] Implementar handlers IPC no `Main Process` para seleção de arquivos, sanitização de nomes (`Lei_01.pdf` -> `Lei 01`), salvamento e carregamento de `.boletim.json`.

## Fase 4: Interface React (Renderer)

- [ ] **Header Bar:** Inputs para `Edição`, `Data` (com gerador automático por extenso e override manual) e botões `Abrir Projeto`, `Salvar Projeto`, `Exportar PDF`.
- [ ] **Document Queue (Esquerda):**
  - Dropzone para múltiplos PDFs.
  - Lista ordenável (`@dnd-kit`) exibindo badge de páginas (`Págs. 3–5`), input rápido para `Título`, `Descrição` (expansível) e seletor de `Categoria/Órgão`.
  - Botão de ação rápida: `Ordenar por Categoria/Órgão`.
  - Botão por item: `Substituir Arquivo` e `Remover`.
- [ ] **Live Preview (Direita):** Renderizador com `pdfjs-dist` permitindo navegar entre Capa, Sumário e páginas internas já compostas.

## Fase 5: Empacotamento Windows

- [ ] Configurar `electron-builder.yml` para gerar instalador NSIS ou executável portátil (`.exe`) sem necessidade de permissões de administrador na máquina da prefeitura.
```
