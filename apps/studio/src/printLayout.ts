import type { PrintSettings } from './model'

export const mmToPoints = 72 / 25.4
export const maxPrintCards = 1000
const maxCardPixels = 8_000_000

export function printLayout(settings: PrintSettings) {
  const { paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm, marginMm, gapMm, bleedMm } = settings
  if (![paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm].every(value => value >= 1 && value <= 2000)
    || ![marginMm, gapMm].every(value => value >= 0 && value <= 2000)
    || !(bleedMm >= 0 && bleedMm <= 5)) return

  const artworkWidth = cardWidthMm + 2 * bleedMm
  const artworkHeight = cardHeightMm + 2 * bleedMm
  if (Math.ceil(artworkWidth * 300 / 25.4) * Math.ceil(artworkHeight * 300 / 25.4) > maxCardPixels) return
  const inset = bleedMm + (settings.cropMarks ? 2.5 : 0)
  const width = cardWidthMm + 2 * inset
  const height = cardHeightMm + 2 * inset
  const columns = Math.floor((paperWidthMm - 2 * marginMm + gapMm + 1e-8) / (width + gapMm))
  const rows = Math.floor((paperHeightMm - 2 * marginMm + gapMm + 1e-8) / (height + gapMm))
  if (columns < 1 || rows < 1) return

  const mirrorHorizontal = (paperWidthMm <= paperHeightMm) === (settings.binding === 'longEdge')
  return {
    rows, columns, perSheet: rows * columns,
    position(slot: number, back = false) {
      const x = marginMm + inset + slot % columns * (width + gapMm)
      const y = marginMm + inset + Math.floor(slot / columns) * (height + gapMm)
      return {
        x: back && mirrorHorizontal ? paperWidthMm - x - cardWidthMm : x,
        y: back && !mirrorHorizontal ? paperHeightMm - y - cardHeightMm : y,
      }
    },
  }
}

export const qrFraction = 0.56

export function qrSizeMm(settings: PrintSettings) {
  return Math.min(settings.cardWidthMm, settings.cardHeightMm) * qrFraction
}

export const minQrModuleMm = 0.65
