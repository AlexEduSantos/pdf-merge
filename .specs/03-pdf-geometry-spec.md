# 03 - Especificação Geométrica e de Layout PDF

## 1. Dimensões Base (Padrão ISO A4 Retrato)

- **Largura da Página (`PAGE_WIDTH`):** `595.28 pt` (210 mm)
- **Altura da Página (`PAGE_HEIGHT`):** `841.89 pt` (297 mm)

## 2. Ativos Vetoriais de Template (`assets/templates/`)

1. `capa-template.pdf`: Página A4 completa com arte própria da capa e áreas reservadas para injeção de texto (Data e Edição).
2. `cabecalho-template.pdf`: Página A4 transparente contendo apenas o cabeçalho superior (brasão, faixa cinza, texto fixo "Boletim Oficial" e ondas vermelha/azul).
   - **Altura Ocupada pelo Cabeçalho (`HEADER_HEIGHT`):** ~`130 pt` a partir do topo (ajustável via arquivo de configuração `layout.config.json`).

## 3. Matemática de Redimensionamento e Alinhamento (`bottom-center`)

Todo documento inserido (seja **Vertical/Retrato** ou **Horizontal/Paisagem**) ocupa uma página A4 individual inteira, sem rotação forçada, obedecendo à caixa útil (`ContentBox`):

- **Margens de Segurança:**
  - `MARGIN_TOP_BELOW_HEADER`: `16 pt` abaixo do limite inferior do cabeçalho.
  - `MARGIN_BOTTOM`: `20 pt` acima da borda inferior da folha.
  - `MARGIN_LEFT` / `MARGIN_RIGHT`: `20 pt` nas laterais.

- **Dimensões da Área Útil (`ContentBox`):**
  - `boxWidth = PAGE_WIDTH - (MARGIN_LEFT + MARGIN_RIGHT)` -> `555.28 pt`
  - `boxHeight = PAGE_HEIGHT - HEADER_HEIGHT - MARGIN_TOP_BELOW_HEADER - MARGIN_BOTTOM` -> `~675.89 pt`

- **Cálculo de Escala Proporcional (`scale`):**
  Dado um PDF de origem com dimensões visíveis (`srcWidth`, `srcHeight` lidas do `CropBox`):

  ```typescript
  const scaleX = boxWidth / srcWidth;
  const scaleY = boxHeight / srcHeight;
  const scale = Math.min(scaleX, scaleY); // Garante que caiba 100% sem cortes nem distorção

  const scaledWidth = srcWidth * scale;
  const scaledHeight = srcHeight * scale;

  Posicionamento (`bottom-center` para Retrato e `top-center` abaixo do cabeçalho para Paisagem; sistema de coordenadas PDF tem origem (0,0) no canto inferior esquerdo):
  ```

```typeScript
const drawX = (PAGE_WIDTH - scaledWidth) / 2; // Centralizado horizontalmente
const isLandscape = srcWidth > srcHeight;
const contentTopY = PAGE_HEIGHT - HEADER_HEIGHT - MARGIN_TOP_BELOW_HEADER;
const drawY = isLandscape ? contentTopY - scaledHeight : MARGIN_BOTTOM;
// Nota: Em documentos horizontais (Paisagem), o documento é centralizado horizontalmente e alinhado logo abaixo do cabeçalho (respeitando MARGIN_TOP_BELOW_HEADER). Em documentos verticais (Retrato), é alinhado à margem inferior (MARGIN_BOTTOM).
```

## 4. Camadas de Desenho por Página de Conteúdo (Ordem Z-Index)

Camada 1 (Base): Página do documento original desenhada com (drawX, drawY, scaledWidth, scaledHeight).

Camada 2 (Cabeçalho Vetorial): cabecalho-template.pdf sobreposto em (0, 0, PAGE_WIDTH, PAGE_HEIGHT).

Camada 3 (Textos Dinâmicos):

Subtítulo da edição ("Telêmaco Borba, {data} - Edição {numero}") alinhado à esquerda abaixo de "Boletim Oficial".

Número da página (pageNumber.toString()) alinhado à direita no canto superior direito, utilizando fonte embutida (Inter-Bold ou Helvetica-Bold).
