import type { PrintSettings } from './model'
import { printDimensionRanges, validPrintDimension, type PrintDimension } from './printDimensions'

export const mmToPoints = 72 / 25.4
export const maxPrintCards = 1000
const maxCardPixels = 8_000_000
const maxExportPixels = 600_000_000

export function exceedsPrintBudget(count: number, settings: PrintSettings) {
  return count > maxPrintCards || count * artworkPixels(settings) > maxExportPixels
}

function artworkPixels({ cardWidthMm, cardHeightMm, bleedMm }: PrintSettings) {
  return Math.ceil((cardWidthMm + 2 * bleedMm) * 300 / 25.4)
    * Math.ceil((cardHeightMm + 2 * bleedMm) * 300 / 25.4)
}

export function printLayout(settings: PrintSettings) {
  const { paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm, marginMm, gapMm, bleedMm } = settings
  if (!(Object.keys(printDimensionRanges) as PrintDimension[]).every(field => validPrintDimension(field, settings[field]))) return

  if (artworkPixels(settings) > maxCardPixels) return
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
