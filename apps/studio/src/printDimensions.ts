export const printDimensionRanges = {
  paperWidthMm: [1, 2000], paperHeightMm: [1, 2000],
  cardWidthMm: [1, 2000], cardHeightMm: [1, 2000],
  marginMm: [0, 2000], gapMm: [0, 2000], bleedMm: [0, 5],
} as const

export type PrintDimension = keyof typeof printDimensionRanges

export function validPrintDimension(field: PrintDimension, value: unknown): value is number {
  const [min, max] = printDimensionRanges[field]
  return typeof value === 'number' && value >= min && value <= max
}
