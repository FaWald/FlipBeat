import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { expect, test, type Page } from '@playwright/test'
import { Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'
import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import jsQR from 'jsqr'
import { raster } from './pdfRaster'

const pixelsPerMm = 6
const standardFontDataUrl = fileURLToPath(new URL('../node_modules/pdfjs-dist/standard_fonts/', import.meta.url)).replaceAll('\\', '/')
const manualDownload = 'Download print PDFs (ZIP)'
const trackId = (index: number) => String(index).padStart(22, '0')
type Slot = readonly [x: number, y: number]

// A4, 65 × 75 mm trim, 2 mm gaps: a centered 2 × 3 grid. Coordinates are mm from the top left.
const frontSlots = [[39, 34], [106, 34], [39, 111], [106, 111], [39, 188], [106, 188]] as const
const longEdgeSlots = [[106, 34], [39, 34], [106, 111], [39, 111], [106, 188], [39, 188]] as const
const shortEdgeSlots = [[39, 188], [106, 188], [39, 111], [106, 111], [39, 34], [106, 34]] as const
const automaticAnswerSlots = [[135, 10], [68, 10], [135, 87], [68, 87], [135, 164], [68, 164]] as const

async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download', { timeout: 45_000 })
  await page.getByRole('button', { name, exact: true }).click()
  const file = await pending
  return { bytes: new Uint8Array(await readFile(await file.path())), filename: file.suggestedFilename() }
}

function render(pdf: PDFDocumentProxy, number: number) {
  return raster(pdf, number, pixelsPerMm * 25.4 / 72)
}

type Raster = Awaited<ReturnType<typeof render>>

function qrAt(image: Raster, [x, y]: Slot) {
  const crop = image.getImageData((x + 12) * pixelsPerMm, (y + 17) * pixelsPerMm, 41 * pixelsPerMm, 41 * pixelsPerMm)
  return jsQR(crop.data, crop.width, crop.height, { inversionAttempts: 'dontInvert' })?.data
}

function answerAt(image: Raster, [x, y]: Slot) {
  return image.getImageData((x + 7) * pixelsPerMm, (y + 7) * pixelsPerMm, 51 * pixelsPerMm, 61 * pixelsPerMm).data
}

function colorAt(image: Raster, x: number, y: number) {
  return Array.from(image.getImageData(x * pixelsPerMm, y * pixelsPerMm, 1, 1).data.slice(0, 3))
}

function isBlank(image: Raster, [x, y]: Slot) {
  return image.getImageData((x + 1) * pixelsPerMm, (y + 1) * pixelsPerMm, 63 * pixelsPerMm, 73 * pixelsPerMm)
    .data.every(channel => channel === 255)
}

async function inspectPrintPasses(page: Page, answerSlots: readonly Slot[], referenceAnswers: Uint8ClampedArray[]) {
  const archive = await download(page, manualDownload)
  expect(archive.filename).toBe('flipbeat-manual-duplex.zip')
  const zip = new ZipReader(new Uint8ArrayReader(archive.bytes))
  try {
    const files = await zip.getEntries()
    expect(files.map(file => file.filename).sort()).toEqual(['backs.pdf', 'fronts.pdf'])
    for (const file of files) {
      if (file.directory) throw new Error('Expected a PDF for the print pass')
      const scannable = file.filename === 'fronts.pdf'
      const pdf = await getDocument({ data: await file.getData(new Uint8ArrayWriter()), standardFontDataUrl }).promise
      try {
        expect(pdf.numPages).toBe(2)
        expect(await pdf.getPageLabels()).toEqual(['1', '2'])
        for (const sheet of [1, 2]) {
          const printPage = await pdf.getPage(sheet)
          const paper = printPage.getViewport({ scale: 1 })
          expect(paper.width).toBeCloseTo(210 * 72 / 25.4)
          expect(paper.height).toBeCloseTo(297 * 72 / 25.4)
          const text = await printPage.getTextContent()
          expect(text.items.flatMap(item => 'str' in item ? [item.str] : [])).toContain(String(sheet))
          const image = await render(pdf, sheet)
          const slots = scannable ? frontSlots : answerSlots
          for (const [index, slot] of slots.entries()) {
            const card = (sheet - 1) * 6 + index + 1
            const label = `${file.filename}, sheet ${sheet}, slot ${index + 1}`
            if (card > 7) {
              expect(isBlank(image, slot), label).toBe(true)
            } else if (scannable) {
              expect(qrAt(image, slot), label).toBe(`FLIPBEAT-V1|S:${trackId(card)}`)
              const [x, y] = slot
              expect(colorAt(image, x + 1, y + 1), label).toEqual([53, 62, 233])
              expect(colorAt(image, x + 64, y + 74), label).toEqual([53, 62, 233])
              expect(colorAt(image, x - 0.5, y + 1), label).toEqual([255, 255, 255])
              expect(colorAt(image, x + 64, y + 75.5), label).toEqual([255, 255, 255])
            } else {
              const answer = answerAt(image, slot)
              const different = referenceAnswers[card - 1].reduce((count, value, offset) =>
                count + Number(Math.abs(value - answer[offset]) > 2), 0)
              expect(different / answer.length, label).toBeLessThan(0.001)
            }
          }
        }
      } finally { await pdf.destroy() }
    }
  } finally { await zip.close() }
}

async function openPrintReview(page: Page, count: number) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const cards = Array.from({ length: count }, (_, index) =>
    `Track ${index + 1},Artist ${index + 1},${1980 + index},https://open.spotify.com/track/${trackId(index + 1)}`)
  await page.getByLabel('CSV file').setInputFiles({
    name: 'cards.csv', mimeType: 'text/csv',
    buffer: Buffer.from(['title,artist,releaseYear,songLink', ...cards].join('\n')),
  })
  await page.getByLabel('Edition name').fill('Manual print trial')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
}

test('print the same centered sheets in two manual passes with matching scannable and answer sides', async ({ page, browser }) => {
  test.setTimeout(120_000)
  await openPrintReview(page, 7)
  const mode = page.getByRole('combobox', { name: 'Print mode', exact: true })
  await expect(mode.getByRole('option', { name: 'Manual duplex', exact: true })).toHaveAttribute('value', 'manualDuplex')
  await page.getByLabel('Card height (mm)').fill('75')
  await page.getByLabel('Card height (mm)').blur()

  // Compare every manual answer to the corresponding existing automatic-duplex artwork.
  const automatic = await getDocument({ data: (await download(page, 'Download print PDF')).bytes }).promise
  const referenceAnswers: Uint8ClampedArray[] = []
  try {
    const firstSheet = await render(automatic, 2)
    referenceAnswers.push(...automaticAnswerSlots.map(slot => answerAt(firstSheet, slot)))
    referenceAnswers.push(answerAt(await render(automatic, 4), automaticAnswerSlots[0]))
  } finally { await automatic.destroy() }

  const output = page.getByRole('combobox', { name: 'PDF output' })
  await output.selectOption('individual')
  await mode.selectOption({ label: 'Manual duplex' })
  await expect(output).toBeHidden()
  const binding = page.getByLabel('Duplex binding')
  await binding.selectOption('longEdge')
  const print = page.getByRole('button', { name: manualDownload, exact: true })
  await page.getByRole('checkbox', { name: 'Apple Music' }).check()
  await expect(print).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Apple Music' }).uncheck()
  await expect(page.getByText('Ready for printing')).toBeVisible()
  await expect(page.getByText(/Cards per sheet: 6.*Sheets: 2.*PDF pages: 4/)).toBeVisible()
  await inspectPrintPasses(page, longEdgeSlots, referenceAnswers)

  await binding.selectOption('shortEdge')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Manual print trial/ }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(mode).toHaveValue('manualDuplex')
  await expect(binding).toHaveValue('shortEdge')
  await page.getByRole('button', { name: 'Back to cards' }).click()
  const backup = await download(page, 'Download .flipbeat backup')

  const clean = await browser.newContext({ locale: 'en-US' })
  try {
    const restored = await clean.newPage()
    await restored.goto(page.url())
    await restored.getByLabel('Restore .flipbeat backup').setInputFiles({
      name: backup.filename, mimeType: 'application/zip', buffer: Buffer.from(backup.bytes),
    })
    await restored.getByRole('button', { name: 'Print review' }).click()
    await expect(restored.getByLabel('Print mode')).toHaveValue('manualDuplex')
    await expect(restored.getByLabel('Duplex binding')).toHaveValue('shortEdge')
    await expect(restored.getByText(/reinsert/i).filter({ hasText: /align/i })).toBeVisible()
    await inspectPrintPasses(restored, shortEdgeSlots, referenceAnswers)

    const calibration = await download(restored, 'Download calibration sheet')
    const testSheet = await getDocument({ data: calibration.bytes, standardFontDataUrl }).promise
    try {
      expect(testSheet.numPages).toBe(2)
      for (const [number, label] of [[1, '1A'], [2, '1B']] as const) {
        const content = await (await testSheet.getPage(number)).getTextContent()
        const mark = content.items.find(item => 'str' in item && item.str === label)
        expect(mark).toBeDefined()
        if (!mark || !('str' in mark)) throw new Error(`Missing calibration mark ${label}`)
        expect(mark.transform[5] > 297 * 72 / 25.4 / 2).toBe(number === 1)
        const text = content.items.flatMap(item => 'str' in item ? [item.str] : []).join(' ')
        expect(text).toContain('100% (actual size)')
        expect(text).toContain('Short edge')
      }
    } finally { await testSheet.destroy() }

    await restored.getByRole('button', { name: 'Deutsch', exact: true }).click()
    const germanMode = restored.getByRole('combobox', { name: 'Druckmodus' })
    await germanMode.selectOption('automaticDuplex')
    await expect(restored.getByRole('combobox', { name: 'PDF-Ausgabe' })).toHaveValue('individual')
    await germanMode.selectOption({ label: 'Manueller Duplexdruck' })
    await expect(germanMode).toHaveValue('manualDuplex')
    await restored.getByLabel('Wendekante').selectOption({ label: 'Lange Kante' })
    await expect(restored.getByLabel('Wendekante')).toHaveValue('longEdge')
  } finally { await clean.close() }
})

for (const { paper, width, left, sideNumbers } of [
  { paper: 'A4', width: 210, left: 39, sideNumbers: true },
  { paper: 'narrow custom paper', width: 152, left: 10, sideNumbers: false },
]) test(`keep a centered manual duplex grid and matching page order on tight ${paper}`, async ({ page }) => {
  await openPrintReview(page, 9)
  await page.getByLabel('Print mode').selectOption('manualDuplex')
  await page.getByLabel('Card height (mm)').fill('67')
  await page.getByLabel('Card height (mm)').blur()
  if (!sideNumbers) {
    await page.getByLabel('Paper width (mm)').fill(String(width))
    await page.getByLabel('Paper width (mm)').blur()
  }
  await expect(page.getByText(/Cards per sheet: 8.*Sheets: 2.*PDF pages: 4/)).toBeVisible()
  if (!sideNumbers) {
    await expect(page.getByText(/use the PDF viewer’s page numbers.*keep or reorder the stack/i)).toBeVisible()
    await page.getByRole('button', { name: 'Deutsch', exact: true }).click()
    await expect(page.getByText(/Seitennummern im PDF-Programm/)).toBeVisible()
    await page.getByRole('button', { name: 'English', exact: true }).click()
  }

  const archive = await download(page, manualDownload)
  const zip = new ZipReader(new Uint8ArrayReader(archive.bytes))
  try {
    const files = await zip.getEntries()
    expect(files.map(file => file.filename).sort()).toEqual(['backs.pdf', 'fronts.pdf'])
    for (const file of files) {
      if (file.directory) throw new Error('Expected a PDF for the print pass')
      const pdf = await getDocument({ data: await file.getData(new Uint8ArrayWriter()), standardFontDataUrl }).promise
      try {
        expect(await pdf.getPageLabels()).toEqual(['1', '2'])
        for (const sheet of [1, 2]) {
          const text = (await (await pdf.getPage(sheet)).getTextContent()).items.filter(item => 'str' in item)
          if (sideNumbers) {
            expect(text.map(item => item.str)).toEqual([String(sheet)])
            expect(text[0].transform[4]).toBeGreaterThan(10 * 72 / 25.4)
            expect(text[0].transform[4] + text[0].width).toBeLessThan(left * 72 / 25.4)
          } else expect(text).toHaveLength(0)
        }
        const scannable = file.filename === 'fronts.pdf'
        // A 274 mm tall grid starts at 11.5 mm, with the last row ending at 285.5 mm.
        const first = await render(pdf, 1)
        expect(colorAt(first, left + 1, 11)).toEqual([255, 255, 255])
        expect(colorAt(first, left + 1, 12)).toEqual([53, 62, 233])
        expect(colorAt(first, left + 1, 285)).toEqual([53, 62, 233])
        expect(colorAt(first, left + 1, 286)).toEqual([255, 255, 255])
        const last = await render(pdf, 2)
        expect(colorAt(last, left + (scannable ? 1 : 68), 12)).toEqual([53, 62, 233])
        expect(colorAt(last, left + (scannable ? 68 : 1), 12)).toEqual([255, 255, 255])
      } finally { await pdf.destroy() }
    }
  } finally { await zip.close() }
})
