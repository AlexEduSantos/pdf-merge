import type { LayoutConfig } from '@shared/types'

/** Dimensões padrão ISO A4 Retrato em pontos (pt) */
export const PAGE_WIDTH = 595.28
export const PAGE_HEIGHT = 841.89

/** Margens e altura de cabeçalho padrão conforme 03-pdf-geometry-spec.md */
export const DEFAULT_HEADER_HEIGHT = 130
export const DEFAULT_MARGIN_TOP_BELOW_HEADER = 16
export const DEFAULT_MARGIN_BOTTOM = 20
export const DEFAULT_MARGIN_LEFT = 20
export const DEFAULT_MARGIN_RIGHT = 20

export interface GeometryMargins {
  pageWidth: number
  pageHeight: number
  headerHeight: number
  marginTopBelowHeader: number
  marginBottom: number
  marginLeft: number
  marginRight: number
}

export interface ContentBox {
  boxWidth: number
  boxHeight: number
  marginLeft: number
  marginBottom: number
}

export interface BottomCenterPlacement {
  scale: number
  scaledWidth: number
  scaledHeight: number
  drawX: number
  drawY: number
  contentBox: ContentBox
}

/**
 * Extrai os parâmetros geométricos de um `LayoutConfig` opcional,
 * aplicando os valores padrão da especificação quando omitidos.
 */
export function resolveGeometryMargins(layout?: Partial<LayoutConfig>): GeometryMargins {
  return {
    pageWidth: layout?.page?.width ?? PAGE_WIDTH,
    pageHeight: layout?.page?.height ?? PAGE_HEIGHT,
    headerHeight: layout?.header?.height ?? DEFAULT_HEADER_HEIGHT,
    marginTopBelowHeader: layout?.header?.marginTopBelowHeader ?? DEFAULT_MARGIN_TOP_BELOW_HEADER,
    marginBottom: layout?.header?.marginBottom ?? DEFAULT_MARGIN_BOTTOM,
    marginLeft: layout?.header?.marginLeft ?? DEFAULT_MARGIN_LEFT,
    marginRight: layout?.header?.marginRight ?? DEFAULT_MARGIN_RIGHT
  }
}

/**
 * Calcula a caixa útil (`ContentBox`) disponível abaixo do cabeçalho vetorial.
 */
export function calculateContentBox(layout?: Partial<LayoutConfig>): ContentBox {
  const m = resolveGeometryMargins(layout)
  const boxWidth = m.pageWidth - (m.marginLeft + m.marginRight)
  const boxHeight = m.pageHeight - m.headerHeight - m.marginTopBelowHeader - m.marginBottom

  if (boxWidth <= 0 || boxHeight <= 0) {
    throw new Error(`Dimensões de ContentBox inválidas: ${boxWidth}x${boxHeight}`)
  }

  return {
    boxWidth,
    boxHeight,
    marginLeft: m.marginLeft,
    marginBottom: m.marginBottom
  }
}

/**
 * Calcula a escala proporcional e as coordenadas de posicionamento para encaixar
 * uma página de origem (`srcWidth` x `srcHeight`) na área útil A4 sem cortes,
 * sem distorção e sem rotação forçada:
 * - Retrato (`srcWidth <= srcHeight`): alinhado em `bottom-center` (`MARGIN_BOTTOM`)
 * - Paisagem (`srcWidth > srcHeight`): centralizado horizontalmente logo abaixo do cabeçalho
 */
export function calculateBottomCenterPlacement(
  srcWidth: number,
  srcHeight: number,
  layout?: Partial<LayoutConfig>
): BottomCenterPlacement {
  if (!Number.isFinite(srcWidth) || !Number.isFinite(srcHeight) || srcWidth <= 0 || srcHeight <= 0) {
    throw new Error(`Dimensões de página de origem inválidas: ${srcWidth}x${srcHeight}`)
  }

  const m = resolveGeometryMargins(layout)
  const contentBox = calculateContentBox(layout)

  const scaleX = contentBox.boxWidth / srcWidth
  const scaleY = contentBox.boxHeight / srcHeight
  const scale = Math.min(scaleX, scaleY)

  const scaledWidth = srcWidth * scale
  const scaledHeight = srcHeight * scale

  // Sistema de coordenadas PDF tem origem (0, 0) no canto inferior esquerdo
  const drawX = (m.pageWidth - scaledWidth) / 2
  const isLandscape = srcWidth > srcHeight
  const contentTopY = m.pageHeight - m.headerHeight - m.marginTopBelowHeader
  const drawY = isLandscape ? contentTopY - scaledHeight : m.marginBottom

  return {
    scale,
    scaledWidth,
    scaledHeight,
    drawX,
    drawY,
    contentBox
  }
}
