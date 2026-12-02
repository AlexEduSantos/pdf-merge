---
name: Gerador de Boletim Oficial — Telêmaco Borba
description: Mesa editorial cívica desktop para diagramação, paginação e exportação offline de Boletins Oficiais municipais.
colors:
  civic-navy: "#18202c"
  ink-slate: "#1e293b"
  action-blue: "#1d4ed8"
  action-blue-bright: "#3b82f6"
  paper-white: "#ffffff"
  workbench-slate: "#f8fafc"
  canvas-desk: "#cbd2d9"
  border-hairline: "#e2e8f0"
  ink-primary: "#0f172a"
  ink-secondary: "#475569"
  ink-muted: "#64748b"
  dark-shell: "#09090b"
  dark-surface: "#18181b"
  dark-border: "#27272a"
  status-saved: "#10b981"
  status-unsaved: "#f59e0b"
  status-danger: "#dc2626"
typography:
  title:
    fontFamily: "'Segoe UI', Inter, -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: "-0.01em"
  body:
    fontFamily: "'Segoe UI', Inter, -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "'Segoe UI', Inter, -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "0.6875rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.05em"
  control:
    fontFamily: "'Segoe UI', Inter, -apple-system, BlinkMacSystemFont, Roboto, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.25
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  pill: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink-slate}"
    textColor: "{colors.paper-white}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 12px"
    height: "32px"
  button-secondary:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-slate}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "32px"
  input-field:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.control}"
    rounded: "{rounded.md}"
    padding: "0 10px"
    height: "32px"
  card-document:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "12px"
  badge-saved:
    backgroundColor: "{colors.status-saved}"
    textColor: "{colors.paper-white}"
    typography: "{typography.label}"
    rounded: "{rounded.pill}"
    padding: "2px 8px"
---

# Design System: Gerador de Boletim Oficial — Telêmaco Borba

## Overview

**Creative North Star: "Mesa Editorial Cívica"**

A interface funciona como uma mesa de diagramação institucional: limpa, precisa e discreta, concebida para desaparecer ao redor do documento oficial que está sendo montado. Em vez de ornamentos ou gradientes decorativos, o sistema apoia-se em hierarquia tipográfica compacta, superfícies neutras bem separadas (barra de janela escura, coluna de controle à esquerda e prancheta neutra de pré-visualização à direita) e indicadores semânticos sóbrios que comunicam estado de salvamento, seção ativa e paginação de relance.

A experiência foi calibrada para operação diária prolongada em telas desktop Windows, alternando com fluidez entre modo claro, modo escuro e acompanhamento do sistema operacional. O protagonismo visual pertence sempre à folha A4 renderizada no preview e à clareza estrutural da fila de atos oficiais.

**Key Characteristics:**
- Silhueta desktop nativa com barra de título escura fixa (`34px`) integrada aos controles da janela do Windows e barra de menus clássica (`Arquivos`, `Editar`, `Exibir`, `Ajuda`).
- Workspace dividido em duas colunas funcionais: configuração + fila ordenável à esquerda e pré-visualização PDF em prancheta contrastada à direita.
- Paleta neutra institucional ancorada em azul-ardósia profundo, com acentos reservados exclusivamente para ações primárias, foco e estados semânticos.
- Numerais tabulares (`tabular-nums`) em todos os contadores dinâmicos (páginas, zoom, edição e totais) para estabilidade óptica durante a navegação.

## Colors

Paleta institucional contida baseada em neutros frios (Slate no modo claro, Zinc no modo escuro) com azul cívico reservado a foco, seleção ativa e ações principais.

### Primary
- **Civic Navy** (`civic-navy`): barra de título superior da janela, mantendo identidade institucional constante independentemente do tema claro ou escuro.
- **Ink Slate** (`ink-slate`): ação primária principal (como `+ Adicionar PDFs` e switches ativos no modo claro), conferindo peso editorial sem saturação excessiva.
- **Action Blue** (`action-blue`) e **Action Blue Bright** (`action-blue-bright`): anéis de foco, links de ação (`procure`), botões primários no modo escuro e marcadores de item ativo.

### Neutral
- **Paper White** (`paper-white`): cartões de edição, cartões de atos oficiais, barra de menus e folha A4 do preview no modo claro.
- **Workbench Slate** (`workbench-slate`): fundo da coluna lateral esquerda para separar os cartões brancos sem depender de sombras pesadas.
- **Canvas Desk** (`canvas-desk`): superfície da prancheta de pré-visualização no modo claro, criando contraste nítido com a folha A4 branca.
- **Border Hairline** (`border-hairline`): bordas de `1px` entre painéis, divisores de menu e contornos de campos em repouso.
- **Ink Primary / Secondary / Muted** (`ink-primary`, `ink-secondary`, `ink-muted`): hierarquia de leitura entre títulos de atos, labels de formulário e metadados auxiliares.
- **Dark Shell / Dark Surface / Dark Border** (`dark-shell`, `dark-surface`, `dark-border`): camadas tonais do modo escuro com contraste legível e `color-scheme: dark` para controles nativos.

### Semantic
- **Status Saved** (`status-saved`): badge `● Salvo`, pontos ativos de `Capa`/`Sumário` e itens válidos no diagnóstico do sistema.
- **Status Unsaved** (`status-unsaved`): badge `● Não salvo` e alertas de arquivos PDF ausentes no disco.
- **Status Danger** (`status-danger`): ações destrutivas (`Remover`, `Limpar lista`, `Sair`) e mensagens de erro de renderização/integridade.

### Named Rules
**The Quiet Workbench Rule.** Acentos azuis e semânticos aparecem apenas em foco, seleção ativa, ações primárias e badges de estado; o restante da interface permanece neutro para nunca competir com o PDF em revisão.

**The Constant Titlebar Rule.** A barra de título superior mantém o tom escuro institucional (`civic-navy`) em ambos os temas, ancorando o aplicativo visualmente como ferramenta desktop dedicada.

## Typography

**Body & UI Font:** `'Segoe UI'` com fallback para `Inter, -apple-system, BlinkMacSystemFont, Roboto, sans-serif`.

**Character:** Família sans-serif única, nativa do ambiente Windows, priorizando legibilidade em densidade operacional, reconhecimento imediato em menus desktop e estabilidade numérica.

### Hierarchy
- **Title** (`700`, `14px` / `0.875rem`, line-height `1.35`, tracking `-0.01em`): títulos de seção (`Atos Oficiais`), títulos de atos na fila e cabeçalhos de modal.
- **Body** (`400`, `13px` / `0.8125rem`, line-height `1.5`): ementas, descrições de modais e mensagens de orientação.
- **Control** (`500`–`600`, `12px` / `0.75rem`, line-height `1.25`): itens de menu, botões, abas de âncora, campos de data/categoria e navegação de páginas.
- **Label** (`600`–`700`, `11px` / `0.6875rem`, line-height `1.3`, tracking `0.05em` quando uppercase): cabeçalho `CONFIGURAÇÃO DA EDIÇÃO`, labels de inputs, badges de paginação e atalhos de teclado.

### Named Rules
**The Tabular Numerals Rule.** Todo dado numérico dinâmico (número da edição, página atual/total, porcentagem de zoom, contagem de atos e badges `Págs. X–Y`) usa `tabular-nums` para impedir trepidação horizontal ao navegar.

## Layout

- **Estrutura vertical em 3 faixas:** Titlebar fixa (`34px`) + Barra de Menus fixa (`36px`) + Área de Trabalho (`flex-1`, `min-h-0`) ocupando `100vh` sem scroll global da página.
- **Split Workspace (`12` colunas em desktop):**
  - Coluna esquerda (`lg:col-span-5 xl:col-span-4`): card fixo de *Configuração da Edição* no topo, cabeçalho da fila, dropzone compacta e lista rolável independente de atos oficiais.
  - Coluna direita (`lg:col-span-7 xl:col-span-8`): barra de controles de preview fixa no topo e prancheta rolável centralizando a folha A4.
- **Responsividade do bloco de edição:** em janelas `1024px–1535px`, `Edição nº` (`4` cols) e `Data` (`8` cols) ocupam a primeira linha e `Data por extenso` ocupa a largura total (`12` cols) para evitar cortes; em `2xl` (`>=1536px`), os três campos alinham-se em uma única linha (`3` / `4` / `5` cols).
- **Ritmo de espaçamento:** base de `4px` (`4`, `8`, `12`, `16`, `24px`), com agrupamento fechado dentro de cards (`8px–12px`) e separação clara entre blocos (`16px`).

## Elevation & Depth

Sistema híbrido **plano por padrão com elevação funcional**: controles e cards permanecem planos com bordas finas de `1px`, enquanto apenas a folha A4 do preview, menus dropdown, combobox via Portal e modais recebem sombra difusa para indicar camada sobreposta.

### Shadow Vocabulary
- **Subtle Card (`2xs`)** (`0 1px 2px rgba(15, 23, 42, 0.04)`): separação discreta dos cartões sobre o fundo `workbench-slate`.
- **Overlay Menu / Portal (`xl`)** (`0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 8px 10px -6px rgba(0, 0, 0, 0.1)`): menus da barra superior, dropdown de categorias via Portal e folha A4 sobre a prancheta `canvas-desk`.
- **Modal Dialog (`2xl`)** (`0 25px 50px -12px rgba(0, 0, 0, 0.25)`): diálogos centrados com `backdrop-blur-xs`.

### Named Rules
**The Paper-First Elevation Rule.** A sombra mais pronunciada da tela principal pertence sempre à folha A4 no preview; cards da fila usam borda e anel de seleção, nunca sombras pesadas em repouso.

## Shapes

- **Controles internos (inputs, botões, itens de menu):** bordas suaves (`6px` a `8px` — `sm` / `md`).
- **Cards e modais:** cantos confortáveis (`12px` — `lg`) com borda contínua de `1px` em todo o perímetro.
- **Badges de status, switches e contadores:** formato pílula (`9999px` — `pill`).
- **Dropzone de PDFs:** retângulo com borda tracejada de `1px` (`8px` radius) que muda para azul suave ao arrastar arquivos.

## Components

Controles refinados, previsíveis e táteis, seguindo convenções familiares de ferramentas desktop profissionais.

### Buttons
- **Shape:** cantos levemente arredondados (`8px`), altura padrão `32px` na fila e `28px` na barra de preview.
- **Primary:** fundo `ink-slate` (modo claro) / `action-blue` (modo escuro), texto branco semibold, transição de `150ms` no hover.
- **Secondary:** fundo `paper-white` / `dark-surface`, borda `1px`, texto neutro; hover escurece/clareia suavemente o fundo.
- **Icon / Ghost:** área clicável compacta (`28px × 28px`) para setas de página, zoom, substituir e remover (hover vermelho apenas em ações destrutivas).

### Chips & Badges
- **Save Status Badge:** pílula translúcida na titlebar com ponto indicador de `6px` (`● Salvo` verde / `● Não salvo` âmbar).
- **Page Range Badge:** chip compacto (`Pág. 3` ou `Págs. 3–5`) com `tabular-nums`; ganha fundo azul suave quando o card está selecionado.

### Cards
- **Corner Style:** `12px` (`lg`), borda `1px` contínua.
- **Selected State:** borda escura `ink-slate` com anel sutil (`ring-1`) no modo claro ou borda `action-blue-bright` no modo escuro.
- **Missing File State:** borda e fundo âmbar suaves com botão inline `Localizar`.

### Inputs & Category Combobox
- **Style:** altura `28px–32px`, borda `1px`, raio `6px–8px`, fundo branco no modo claro e `dark-shell`/`dark-surface` no modo escuro.
- **Focus:** borda azul com anel difuso de `2px` (`ring-blue-600/15` claro, `ring-blue-500/20` escuro), sem flash branco no modo escuro.
- **Category Combobox:** dropdown renderizado via `createPortal` (`position: fixed`) com reposicionamento automático para cima próximo à borda inferior, listando sempre todas as categorias configuradas ao abrir e aceitando digitação livre com filtro e teclado (`↑`/`↓`/`Enter`/`Esc`).

### Navigation
- **Menu Bar:** 4 menus horizontais (`Arquivos`, `Editar`, `Exibir`, `Ajuda`) com troca fluida por hover quando um menu já está aberto, atalhos alinhados à direita e submenu `Projetos Recentes`.
- **Section Anchors:** controle segmentado na barra do preview (`Capa •`, `Sumário •`, `Atos Oficiais [N atos]`) exibido dinamicamente conforme os toggles ativos.

### Live PDF Preview (Signature Component)
- Barra superior unificada com âncoras, navegação editável (`Página [ 3 ] de 12`), zoom (`- 90% +`), `Ajustar` e `Atualizar`.
- Suporte a troca de página por scroll do mouse (e `Ctrl + Scroll` para zoom), sobreposição opcional de guias tracejadas de cabeçalho e `ContentBox`, esqueleto proporcional A4 durante carregamento e estado vazio instrutivo.

## Do's and Don'ts

### Do:
- **Do** manter todos os menus/dropdowns dentro de containers roláveis renderizados via `createPortal` (`position: fixed`) para evitar recortes por `overflow`.
- **Do** aplicar `tabular-nums` em qualquer contador de página, zoom, edição ou quantidade de arquivos.
- **Do** fornecer pares explícitos `light` e `dark:` para qualquer classe `focus:bg-*` ou `hover:bg-*`, preservando contraste mínimo `4.5:1`.
- **Do** usar `title` e atalhos de teclado consistentes nos itens de menu e botões de ícone.

### Don't:
- **Don't** usar `<datalist>` nativo do navegador para seleção de categorias configuráveis (ele filtra pelo valor atual e quebra o tema escuro).
- **Don't** adicionar gradientes decorativos, sombras pesadas em cards da fila ou animações de entrada coreografadas na carga do aplicativo.
- **Don't** colocar bordas coloridas em apenas um lado de cards arredondados; sinalize seleção ou alerta com borda completa e tint suave.
