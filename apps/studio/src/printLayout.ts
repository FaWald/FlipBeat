import type { PrintSettings } from './model'
import { printDimensionRanges, validPrintDimension, type PrintDimension } from './printDimensions'

export const mmToPoints = 72 / 25.4
export const maxPrintCards = 1000
export const sheetNumberSize = 8
const maxCardPixels = 8_000_000
const maxExportPixels = 600_000_000

export function printOutput(settings: PrintSettings, calibration = false) {
  if (calibration) return 'calibration'
  return settings.mode === 'manualDuplex' ? 'manualDuplex' : settings.output
}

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

  const separateSheets = settings.mode === 'separateSheets'
  const centerGrid = separateSheets || settings.mode === 'manualDuplex'
  const left = centerGrid ? (paperWidthMm - columns * width - (columns - 1) * gapMm) / 2 : marginMm
  const top = centerGrid ? (paperHeightMm - rows * height - (rows - 1) * gapMm) / 2 : marginMm
  const mirrorHorizontal = (paperWidthMm <= paperHeightMm) === (settings.binding === 'longEdge')
  const headerSpace = (top - marginMm) * mmToPoints
  const sideSpace = (left - marginMm) * mmToPoints
  // The side strip allows padding around up to four digits at 8 pt.
  const sheetNumber = headerSpace >= sheetNumberSize + 4
    ? { centerX: paperWidthMm * mmToPoints / 2, baseline: (paperHeightMm - marginMm) * mmToPoints - (headerSpace + sheetNumberSize) / 2 }
    : sideSpace >= 24 && (paperHeightMm - 2 * marginMm) * mmToPoints >= sheetNumberSize + 4
      ? { centerX: marginMm * mmToPoints + sideSpace / 2, baseline: (paperHeightMm * mmToPoints - sheetNumberSize) / 2 }
      : undefined
  return {
    rows, columns, perSheet: rows * columns, sheetNumber,
    position(slot: number, back = false) {
      const x = left + inset + slot % columns * (width + gapMm)
      const y = top + inset + Math.floor(slot / columns) * (height + gapMm)
      const mirror = back && !separateSheets
      return {
        x: mirror && mirrorHorizontal ? paperWidthMm - x - cardWidthMm : x,
        y: mirror && !mirrorHorizontal ? paperHeightMm - y - cardHeightMm : y,
      }
    },
  }
}

export const qrFraction = 0.56

export function qrSizeMm(settings: PrintSettings) {
  return Math.min(settings.cardWidthMm, settings.cardHeightMm) * qrFraction
}

export const minQrModuleMm = 0.65
