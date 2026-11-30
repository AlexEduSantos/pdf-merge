# 01 - Especificação de Produto (PRD) — Gerador de Boletim Oficial

## 1. Visão Geral
Aplicação desktop standalone (Windows) para uso local na Prefeitura Municipal de Telêmaco Borba, destinada à diagramação automatizada, unificação, paginação e otimização do **Boletim Oficial do Município**, substituindo o fluxo manual no Adobe InDesign.
- **Premissas de Infraestrutura:** 100% offline, sem banco de dados, sem autenticação, sem serviços externos. Persistência feita via arquivos locais de projeto (`.boletim.json`).

## 2. Entidades e Metadados

### 2.1. Metadados da Edição (`EditionMetadata`)
- `editionNumber` (string/number, obrigatório): Ex: `"2001"`.
- `publicationDate` (ISO date string, obrigatório): Gera automaticamente a string por extenso em português (ex: `"28 de novembro de 2026"`), permitindo edição manual livre do texto final.
- `municipalityHeaderText` (string, padrão): `"Telêmaco Borba, {dataExtenso} - Edição {editionNumber}"`.
- `includeCover` (boolean, opcional, padrão `true`): Define se a página de Capa será incluída no Boletim.
- `includeToc` (boolean, opcional, padrão `true`): Define se as páginas de Sumário dinâmico serão incluídas no Boletim.

### 2.2. Documento na Fila (`DocumentItem`)
Cada arquivo PDF importado representa uma entrada única e ocupa páginas inteiras e exclusivas:
- `id` (UUID): Identificador único na fila.
- `filePath` (string, obrigatório): Caminho absoluto local do PDF original.
- `fileName` (string, leitura): Nome original do arquivo.
- `title` (string, obrigatório): Inicializado automaticamente a partir do `fileName` sanitizado (ex: `Lei_Complementar_113-2022.pdf` -> `"Lei Complementar 113 2022"`), totalmente editável pelo usuário.
- `description` (string, opcional): Ementa ou resumo curto exibido abaixo do título no sumário.
- `category` (string, obrigatório): Órgão ou seção (ex: `"Poder Executivo"`, `"Atos do Legislativo"`, `"Licitações e Contratos"`, `"Recursos Humanos"`, `"Editais e Comunicados"`). Deve permitir seleção em lista predefinida ou digitação livre (combobox).
- `pageCount` (number, leitura): Quantidade de páginas do PDF original.
- `startPage` / `endPage` (number, calculado): Intervalo dinâmico de páginas que o documento ocupará no Boletim final.

## 3. Funcionalidades Principais

1. **Gestão de Fila de Documentos:**
   - Importação múltipla via seletor de arquivos ou arrastar e soltar (Drag & Drop) do Windows Explorer.
   - Reordenação manual via Drag & Drop (`@dnd-kit`).
   - **Ordenação Automática por Categoria/Órgão:** Botão para agrupar e ordenar os documentos seguindo uma ordem hierárquica configurável de categorias/órgãos (mantendo a ordem relativa dentro de cada grupo).
   - **Substituição de Arquivo:** Ação por item que troca o `filePath` por um novo PDF mantendo a posição na fila, `title`, `description` e `category` já preenchidos.
   - Remoção de item com recálculo imediato de paginação.

2. **Regras de Paginação e Estrutura do Boletim:**
   - **Capa (Opcional — ativada por padrão):** Design próprio (carregado de template vetorial) com campos dinâmicos injetados (`Data` e `Edição`). Quando habilitada, conta como **Página 1**, porém **não exibe número de página impresso**. Quando desabilitada, a numeração inicia em `1` na primeira página seguinte (Sumário ou primeiro Ato Oficial).
   - **Sumário Dinâmico (Opcional — ativado por padrão):** Lista agrupada por `Categoria/Órgão` contendo `Título`, `Descrição` (se preenchida) e número da página inicial (`startPage`). Caso o sumário ultrapasse 1 página, o sistema deve quebrar páginas automaticamente e recalcular os números de página de todos os atos subsequentes antes da renderização final. As páginas do sumário exibem o cabeçalho padrão e numeração sequencial (`2`, `3`, etc. com capa; ou `1`, `2`, etc. sem capa). Quando desabilitado, os atos oficiais iniciam imediatamente após a capa (pág. `2`) ou na página `1` (sem capa).
   - **Corpo do Boletim (Atos Oficiais):** Cada documento começa obrigatoriamente em uma **nova página**. Recebe cabeçalho padrão no topo e numeração sequencial no canto superior direito.

3. **Persistência Local de Rascunho:**
   - Salvar e abrir arquivo de projeto (`.boletim.json`) contendo metadados da edição, ordem dos documentos e textos editados.
   - Alerta visual caso algum `filePath` referenciado no `.boletim.json` tenha sido movido ou excluído do disco.

4. **Pré-visualização e Exportação:**
   - Preview interativo das páginas montadas (Capa, Sumário e Atos) antes de exportar.
   - Exportação em dois perfis: **Web / Portal (Otimizado ~150 DPI)** e **Alta Qualidade / Impressão (300 DPI)**.