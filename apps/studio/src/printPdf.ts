import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib'
import { reviewPrint, type Edition, type PrintSettings } from './model'
import { printCardCode } from './cardCode'
import { cardArtwork } from './cardArtwork'
import { maxPrintCards, minQrModuleMm, mmToPoints, printLayout, qrSizeMm } from './printLayout'
import { qrSymbol } from './qrSymbol'
import { verifyPdfQrs } from './verifyPdfQrs'

export class PrintError extends Error {
  constructor(readonly kind: 'layout' | 'selection' | 'limit' | 'qr' | 'artwork', readonly card?: string) {
    super(kind)
  }
}

const points = (mm: number) => mm * mmToPoints
const black = rgb(0, 0, 0)
const white = rgb(1, 1, 1)

function marks(page: PDFPage, settings: PrintSettings, x: number, y: number) {
  const { cardWidthMm: width, cardHeightMm: height, paperHeightMm, bleedMm } = settings
  const gap = bleedMm + 0.35
  const length = 2
  function line(x1: number, y1: number, x2: number, y2: number) {
    page.drawLine({ start: { x: points(x1), y: points(paperHeightMm - y1) },
      end: { x: points(x2), y: points(paperHeightMm - y2) }, thickness: 0.35, color: black })
  }
  for (const horizontal of [-1, 1]) {
    for (const vertical of [-1, 1]) {
      const cx = x + (horizontal > 0 ? width : 0)
      const cy = y + (vertical > 0 ? height : 0)
      line(cx + horizontal * gap, cy, cx + horizontal * (gap + length), cy)
      line(cx, cy + vertical * gap, cx, cy + vertical * (gap + length))
    }
  }
}

export async function exportPrintPdf(edition: Edition, settings: PrintSettings, calibrationInstructions?: string) {
  const layout = printLayout(settings)
  if (!layout) throw new PrintError('layout')
  const document = await PDFDocument.create()
  const { paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm, bleedMm } = settings
  const addPage = () => document.addPage([points(paperWidthMm), points(paperHeightMm)])
  const verified: Parameters<typeof verifyPdfQrs>[1] = []
  if (calibrationInstructions !== undefined) {
    const font = await document.embedFont(StandardFonts.HelveticaBold)
    const slots = [...new Set([0, layout.columns - 1, (layout.rows - 1) * layout.columns, layout.perSheet - 1])]
    for (const back of [false, true]) {
      const page = addPage()
      slots.forEach((slot, index) => {
        const { x, y } = layout.position(slot, back)
        page.drawRectangle({ x: points(x), y: points(paperHeightMm - y - cardHeightMm),
          width: points(cardWidthMm), height: points(cardHeightMm), borderWidth: 0.5, borderColor: black })
        if (settings.cropMarks) marks(page, settings, x, y)
        const center = { x: points(x + cardWidthMm / 2), y: points(paperHeightMm - y - cardHeightMm / 2) }
        const arm = points(Math.min(cardWidthMm, cardHeightMm) / 12)
        page.drawLine({ start: { x: center.x - arm, y: center.y }, end: { x: center.x + arm, y: center.y }, thickness: 0.5, color: black })
        page.drawLine({ start: { x: center.x, y: center.y - arm }, end: { x: center.x, y: center.y + arm }, thickness: 0.5, color: black })
        const label = `${index + 1}${back ? 'B' : 'A'}`
        page.drawText(label, { font, size: Math.min(18, points(cardWidthMm / 4)),
          x: points(x + cardWidthMm / 4), y: points(paperHeightMm - y - cardHeightMm / 3) })
      })
      const size = Math.min(9, points(paperWidthMm * 0.94) * 9 / font.widthOfTextAtSize(calibrationInstructions, 9))
      const instructionY = Math.min(points(2), (points(paperHeightMm) - size) / 2)
      const x = (points(paperWidthMm) - font.widthOfTextAtSize(calibrationInstructions, size)) / 2
      page.drawRectangle({ x: Math.max(0, x - 2), y: Math.max(0, instructionY - 2), width: points(paperWidthMm) - 2 * Math.max(0, x - 2), height: size + 4, color: white })
      page.drawText(calibrationInstructions, { font, size, x, y: instructionY })
    }
  } else {
    const review = reviewPrint(edition)
    if (!review.ready) throw new PrintError('selection')
    if (review.selected.length > maxPrintCards) throw new PrintError('limit')
    const symbolMm = qrSizeMm(settings)
    const artwork = await cardArtwork(edition.design, edition.logo)
    try {
      const frontArt = await artwork.face(settings)
      const frontImage = await document.embedPng(await frontArt!.arrayBuffer())
      for (let offset = 0; offset < review.selected.length; offset += layout.perSheet) {
        const front = addPage()
        const pageNumber = document.getPageCount()
        const back = addPage()
        const sheet = review.selected.slice(offset, offset + layout.perSheet)
        for (const [slot, { card }] of sheet.entries()) {
          const payload = printCardCode(card, review.targets)
          if (!payload) throw new PrintError('qr', card.title)
          const symbol = qrSymbol(payload)
          if (symbolMm / symbol.size < minQrModuleMm) throw new PrintError('qr', card.title)
          const answer = await artwork.face(settings, card)
          if (!answer) throw new PrintError('artwork', card.title)
          const answerImage = await document.embedPng(await answer.arrayBuffer())
          const frontPosition = layout.position(slot)
          const backPosition = layout.position(slot, true)
          for (const [page, position, image] of [[front, frontPosition, frontImage], [back, backPosition, answerImage]] as const) {
            page.drawImage(image, {
              x: points(position.x - bleedMm), y: points(paperHeightMm - position.y - cardHeightMm - bleedMm),
              width: points(cardWidthMm + 2 * bleedMm), height: points(cardHeightMm + 2 * bleedMm),
            })
            if (settings.cropMarks) marks(page, settings, position.x, position.y)
          }
          const x = frontPosition.x + (cardWidthMm - symbolMm) / 2
          const y = frontPosition.y + (cardHeightMm - symbolMm) / 2
          front.drawRectangle({ x: points(x), y: points(paperHeightMm - y - symbolMm),
            width: points(symbolMm), height: points(symbolMm), color: white })
          front.drawSvgPath(symbol.path, { x: points(x), y: points(paperHeightMm - y),
            scale: points(symbolMm) / symbol.size, color: black })
          verified.push({ page: pageNumber, x: points(x), y: points(y), size: points(symbolMm), payload, card: card.title })
        }
      }
    } finally {
      artwork.dispose()
    }
  }
  const bytes = await document.save()
  if (verified.length) {
    const problem = await verifyPdfQrs(bytes, verified)
    if (problem !== undefined) throw new PrintError('qr', problem)
  }
  if (calibrationInstructions !== undefined || settings.output === 'combined') return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' })

  const { BlobWriter, Uint8ArrayReader, ZipWriter } = await import('@zip.js/zip.js')
  const zip = new ZipWriter(new BlobWriter('application/zip'), { level: 0, useWebWorkers: false })
  for (const index of document.getPageIndices()) {
    const output = await PDFDocument.create()
    const [page] = await output.copyPages(document, [index])
    output.addPage(page)
    const number = String(index + 1).padStart(3, '0')
    await zip.add(`page-${number}-${index % 2 === 0 ? 'front' : 'back'}.pdf`, new Uint8ArrayReader(await output.save()))
  }
  return zip.close()
}
