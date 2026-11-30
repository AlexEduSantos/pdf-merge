import { describe, expect, it } from 'vitest'
import {
  calculateBottomCenterPlacement,
  calculateContentBox,
  DEFAULT_MARGIN_BOTTOM,
  PAGE_WIDTH
} from '../geometry'

describe('geometry - calculateBottomCenterPlacement', () => {
  it('calcula a ContentBox padrão A4 corretamente', () => {
    const box = calculateContentBox()
    expect(box.boxWidth).toBeCloseTo(555.28, 2)
    expect(box.boxHeight).toBeCloseTo(675.89, 2)
  })

  it('posiciona página A4 Retrato (595.28 x 841.89) em bottom-center sem cortes', () => {
    const res = calculateBottomCenterPlacement(595.28, 841.89)
    // scaleY = 675.89 / 841.89 ≈ 0.80282 < scaleX = 555.28 / 595.28 ≈ 0.93280
    expect(res.scale).toBeCloseTo(675.89 / 841.89, 5)
    expect(res.scaledHeight).toBeCloseTo(675.89, 2)
    expect(res.scaledWidth).toBeLessThanOrEqual(res.contentBox.boxWidth)
    expect(res.drawY).toBe(DEFAULT_MARGIN_BOTTOM)
    expect(res.drawX).toBeCloseTo((PAGE_WIDTH - res.scaledWidth) / 2, 2)
  })

  it('posiciona página A4 Paisagem (841.89 x 595.28) limitada pela largura (scaleX) centralizada logo abaixo do cabeçalho', () => {
    const res = calculateBottomCenterPlacement(841.89, 595.28)
    // scaleX = 555.28 / 841.89 ≈ 0.65956 < scaleY = 675.89 / 595.28 ≈ 1.13541
    expect(res.scale).toBeCloseTo(555.28 / 841.89, 5)
    expect(res.scaledWidth).toBeCloseTo(555.28, 2)
    expect(res.scaledHeight).toBeLessThan(res.contentBox.boxHeight)
    expect(res.drawX).toBeCloseTo(20, 2)
    // Topo do documento encosta em PAGE_HEIGHT - HEADER_HEIGHT - MARGIN_TOP_BELOW_HEADER (841.89 - 130 - 16 = 695.89)
    expect(res.drawY + res.scaledHeight).toBeCloseTo(695.89, 2)
  })

  it('posiciona página Ofício (612 x 1008) limitada pela altura (scaleY)', () => {
    const res = calculateBottomCenterPlacement(612, 1008)
    expect(res.scale).toBeCloseTo(675.89 / 1008, 5)
    expect(res.scaledHeight).toBeCloseTo(675.89, 2)
    expect(res.scaledWidth).toBeLessThan(res.contentBox.boxWidth)
    expect(res.drawY).toBe(DEFAULT_MARGIN_BOTTOM)
    expect(res.drawX).toBeCloseTo((PAGE_WIDTH - res.scaledWidth) / 2, 2)
  })

  it('posiciona página Carta / Letter (612 x 792) sem distorção', () => {
    const res = calculateBottomCenterPlacement(612, 792)
    const expectedScale = Math.min(555.28 / 612, 675.89 / 792)
    expect(res.scale).toBeCloseTo(expectedScale, 5)
    expect(res.scaledWidth).toBeCloseTo(612 * expectedScale, 2)
    expect(res.scaledHeight).toBeCloseTo(792 * expectedScale, 2)
    expect(res.drawY).toBe(DEFAULT_MARGIN_BOTTOM)
  })

  it('lança erro para dimensões inválidas (<= 0 ou NaN)', () => {
    expect(() => calculateBottomCenterPlacement(0, 841.89)).toThrow()
    expect(() => calculateBottomCenterPlacement(595.28, -10)).toThrow()
    expect(() => calculateBottomCenterPlacement(Number.NaN, 841.89)).toThrow()
  })
})
