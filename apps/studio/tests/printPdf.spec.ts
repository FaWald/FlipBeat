import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { createCanvas } from '@napi-rs/canvas'
import { expect, test, type Page } from '@playwright/test'
import { PDFDocument } from 'pdf-lib'
import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { TextWriter, Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'
import jsQR from 'jsqr'

const points = (mm: number) => mm * 72 / 25.4
const standardFontDataUrl = fileURLToPath(new URL('../node_modules/pdfjs-dist/standard_fonts/', import.meta.url)).replaceAll('\\', '/')

function trackId(index: number) { return String(index).padStart(22, '0') }

async function importCards(page: Page, countOrTrackNumbers: number | number[]) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const numbers = typeof countOrTrackNumbers === 'number'
    ? Array.from({ length: countOrTrackNumbers }, (_, index) => index + 1) : countOrTrackNumbers
  const cards = numbers.map(number =>
    `Été ${number},Noël ${number},${1980 + (number - 1) % 40},https://open.spotify.com/track/${trackId(number)}`)
  await page.getByLabel('CSV file').setInputFiles({
    name: 'cards.csv', mimeType: 'text/csv',
    buffer: Buffer.from(['title,artist,releaseYear,songLink', ...cards].join('\n')),
  })
  await page.getByLabel('Edition name').fill('Print trial')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
}

async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download', { timeout: 90_000 })
  await page.getByRole('button', { name, exact: true }).click()
  const file = await pending
  return { bytes: new Uint8Array(await readFile(await file.path())), filename: file.suggestedFilename() }
}

async function raster(pdf: PDFDocumentProxy, number: number) {
  const page = await pdf.getPage(number)
  const viewport = page.getViewport({ scale: 2 })
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  const context = canvas.getContext('2d')
  await page.render({ canvasContext: context as unknown as CanvasRenderingContext2D, canvas: canvas as unknown as HTMLCanvasElement, viewport }).promise
  page.cleanup()
  return context
}

function decodeCard(context: Awaited<ReturnType<typeof raster>>, x: number, y: number, width = 65, height = width) {
  const edge = Math.min(width, height) * 0.31
  const size = Math.round(points(edge * 2) * 2)
  const image = context.getImageData(Math.round(points(x + width / 2 - edge) * 2),
    Math.round(points(y + height / 2 - edge) * 2), size, size)
  return jsQR(image.data, size, size, { inversionAttempts: 'dontInvert' })?.data
}

function pixel(context: Awaited<ReturnType<typeof raster>>, x: number, y: number) {
  return Array.from(context.getImageData(Math.round(points(x) * 2), Math.round(points(y) * 2), 1, 1).data.slice(0, 3))
}

function answerPixels(context: Awaited<ReturnType<typeof raster>>, x: number, y: number) {
  return context.getImageData(Math.round(points(x + 8) * 2), Math.round(points(y + 8) * 2), 250, 250).data
}

test('print centered scannable and answer faces in the same slots on separate sheets', async ({ page }) => {
  test.setTimeout(120_000)
  async function setSeparateLayout(tab: Page) {
    await expect(tab.getByLabel('Print mode')).toBeVisible()
    await tab.getByLabel('Print mode').selectOption({ label: 'Separate sheets' })
    for (const [field, value] of [['Card width (mm)', '62'], ['Card height (mm)', '58'],
      ['Margin (mm)', '11'], ['Gap (mm)', '5'], ['Bleed (mm)', '2']]) {
      const input = tab.getByLabel(field, { exact: true })
      await input.fill(value)
      await input.blur()
    }
    await tab.getByLabel('Crop marks').check()
  }

  await importCards(page, 38)
  await setSeparateLayout(page)
  await expect(page.getByLabel('Duplex binding')).toBeHidden()
  await expect(page.getByText(/Columns × rows: 2 × 3.*Sheets: 14.*PDF pages: 14/)).toBeVisible()
  const { bytes, filename } = await download(page, 'Download print PDF')
  expect(filename).toBe('flipbeat-cards.pdf')
  const pdf = await getDocument({ data: bytes }).promise
  const background = [53, 62, 233]
  const white = [255, 255, 255]
  try {
    expect(pdf.numPages).toBe(14)
    for (let pair = 0; pair < 7; pair += 1) {
      const front = await raster(pdf, 2 * pair + 1)
      const back = await raster(pdf, 2 * pair + 2)
      // On A4 the centered 147 × 211 mm footprint starts at (31.5, 43).
      // The 2 mm bleed and 2.5 mm crop margin put trim at the positions below.
      for (const [slot, [x, y]] of [[36, 47.5], [112, 47.5], [36, 119.5],
        [112, 119.5], [36, 191.5], [112, 191.5]].entries()) {
        const number = pair * 6 + slot + 1
        const occupied = number <= 38
        expect(decodeCard(front, x, y, 62, 58)).toBe(occupied ? `FLIPBEAT-V1|S:${trackId(number)}` : undefined)
        expect(decodeCard(back, x, y, 62, 58)).toBeUndefined()
        for (const face of [front, back]) {
          expect(pixel(face, x - 1.5, y + 6)).toEqual(occupied ? background : white)
          expect(pixel(face, x + 63.5, y + 6)).toEqual(occupied ? background : white)
          expect(pixel(face, x + 6, y - 1.5)).toEqual(occupied ? background : white)
          expect(pixel(face, x + 6, y + 59.5)).toEqual(occupied ? background : white)
          expect(pixel(face, x - 3.5, y + 6)).toEqual(white)
          expect(pixel(face, x + 6, y + 61.5)).toEqual(white)
          const cropShade = Math.min(...[-0.2, 0, 0.2].map(offset => pixel(face, x - 3.5, y + offset)[0]))
          if (occupied) expect(cropShade).toBeLessThan(210)
          else expect(cropShade).toBe(255)
        }
      }
    }

    const finalAnswers = await raster(pdf, 14)
    const reference = await page.context().newPage()
    // Print the expected answers in the same slots with different neighbors,
    // so comparing artwork also detects an answer taken from a nearby card.
    await importCards(reference, [37, 101, 102, 103, 104, 105, 106, 38])
    await setSeparateLayout(reference)
    const expected = await getDocument({ data: (await download(reference, 'Download print PDF')).bytes }).promise
    try {
      for (const [x, pageNumber] of [[36, 2], [112, 4]]) {
        const referenceAnswers = await raster(expected, pageNumber)
        const actual = answerPixels(finalAnswers, x, 47.5)
        const sample = answerPixels(referenceAnswers, x, 47.5)
        const different = sample.reduce((count, value, index) => count + Number(Math.abs(value - actual[index]) > 2), 0)
        expect(different / sample.length).toBeLessThan(0.001)
      }
    } finally { await expected.destroy(); await reference.close() }
  } finally { await pdf.destroy() }
})

test('save separate sheets in either language and restore the print mode from a backup', async ({ page, browser }) => {
  await importCards(page, 1)
  const mode = page.getByLabel('Print mode')
  await expect(mode).toHaveValue('automaticDuplex')
  await page.getByLabel('Duplex binding').selectOption('shortEdge')
  await page.getByRole('button', { name: 'Deutsch' }).click()
  await page.getByLabel('Druckmodus').selectOption({ label: 'Separate Bögen' })
  await expect(page.getByText(/Bei 100 % \(tatsächliche Größe\) einseitig drucken/)).toBeVisible()
  await page.getByRole('button', { name: 'English' }).click()
  await expect(page.getByText(/Cut out the cards and join the scannable and answer faces/)).toBeVisible()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Print trial/ }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(mode).toHaveValue('separateSheets')

  await page.getByRole('button', { name: 'Back to cards' }).click()
  const backup = await download(page, 'Download .flipbeat backup')
  const zip = new ZipReader(new Uint8ArrayReader(backup.bytes))
  try {
    const settings = (await zip.getEntries()).find(file => file.filename === 'print/settings.json')
    if (!settings || settings.directory) throw new Error('Missing print/settings.json')
    expect(JSON.parse(await settings.getData(new TextWriter()))).toMatchObject({ mode: 'separateSheets', binding: 'shortEdge' })
  } finally { await zip.close() }

  const clean = await browser.newContext({ locale: 'en-US' })
  try {
    const restored = await clean.newPage()
    await restored.goto(page.url())
    await restored.getByLabel('Restore .flipbeat backup').setInputFiles({
      name: backup.filename, mimeType: 'application/zip', buffer: Buffer.from(backup.bytes),
    })
    await restored.getByRole('button', { name: 'Print review' }).click()
    await expect(restored.getByLabel('Print mode')).toHaveValue('separateSheets')
    await expect(restored.getByLabel('Duplex binding')).toBeHidden()
    await restored.getByRole('checkbox', { name: 'Include Été 1' }).uncheck()
    await expect(restored.getByRole('button', { name: 'Download print PDF' })).toBeDisabled()

    const calibration = await download(restored, 'Download calibration sheet')
    const pdf = await getDocument({ data: calibration.bytes, standardFontDataUrl }).promise
    try {
      expect(pdf.numPages).toBe(2)
      const front = (await (await pdf.getPage(1)).getTextContent()).items.filter(item => 'str' in item)
      const back = (await (await pdf.getPage(2)).getTextContent()).items.filter(item => 'str' in item)
      for (const [items, side] of [[front, 'A'], [back, 'B']] as const) {
        const text = items.map(item => item.str).join(' ')
        expect(text).toContain(`1${side}`)
        expect(text).toContain('Print single-sided at 100% (actual size).')
        expect(text).not.toContain('Short edge')
      }
      expect(back.find(item => item.str === '1B')?.transform).toEqual(front.find(item => item.str === '1A')?.transform)
    } finally { await pdf.destroy() }

    await restored.getByLabel('Print mode').selectOption({ label: 'Automatic duplex' })
    await expect(restored.getByLabel('Duplex binding')).toHaveValue('shortEdge')
  } finally { await clean.close() }
})

test('export one selected card and mirror its answer into the matching A4 slot', async ({ page }) => {
  test.setTimeout(100_000)
  await importCards(page, 1)
  await expect(page.getByText(/Columns × rows: 2 × 4.*PDF pages: 2/)).toBeVisible()
  const { bytes, filename } = await download(page, 'Download print PDF')
  expect(filename).toBe('flipbeat-cards.pdf')
  const pdf = await getDocument({ data: bytes }).promise
  try {
    expect(pdf.numPages).toBe(2)
    const front = await raster(pdf, 1)
    const back = await raster(pdf, 2)
    const paper = (await pdf.getPage(1)).getViewport({ scale: 1 })
    expect(paper.width).toBeCloseTo(points(210))
    expect(paper.height).toBeCloseTo(points(297))
    expect(decodeCard(front, 10, 10)).toBe(`FLIPBEAT-V1|S:${trackId(1)}`)
    expect(decodeCard(back, 135, 10)).toBeUndefined()
    expect(pixel(front, 11, 11)).toEqual([53, 62, 233])
    expect(pixel(front, 76, 11)).toEqual([255, 255, 255])
    expect(pixel(back, 11, 11)).toEqual([255, 255, 255])
    expect(pixel(back, 136, 11)).toEqual([53, 62, 233])
  } finally { await pdf.destroy() }
  for (const field of ['Card width (mm)', 'Card height (mm)']) {
    const input = page.getByLabel(field, { exact: true })
    await input.fill('32')
    await input.blur()
  }
  await expect(page.getByText('The cards are too small for readable QR codes.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download print PDF' })).toBeDisabled()
  await page.getByRole('checkbox', { name: 'Include Été 1' }).uncheck()
  await expect(page.getByRole('button', { name: 'Download print PDF' })).toBeDisabled()
})

test('save print settings and export short-edge calibration and separate PDF pages', async ({ page }) => {
  test.setTimeout(100_000)
  await importCards(page, 10)
  const settings = page.getByRole('group', { name: 'Print settings' })
  await settings.getByLabel('Paper format').selectOption('letter')
  await settings.getByLabel('Card width (mm)').fill('900')
  await settings.getByLabel('Card width (mm)').blur()
  await expect(page.getByText(/No printable layout/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download print PDF' })).toBeDisabled()
  await settings.getByLabel('Card width (mm)').fill('60')
  await settings.getByLabel('Card width (mm)').blur()
  await settings.getByLabel('Bleed (mm)').fill('2')
  await settings.getByLabel('Bleed (mm)').blur()
  await settings.getByLabel('Crop marks').check()
  await settings.getByLabel('Duplex binding').selectOption('shortEdge')
  await settings.getByLabel('PDF output').selectOption('individual')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Print trial/ }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(settings.getByLabel('Bleed (mm)')).toHaveValue('2')
  await expect(settings.getByLabel('Duplex binding')).toHaveValue('shortEdge')
  await expect(settings.getByLabel('PDF output')).toHaveValue('individual')
  await expect(page.getByText(/Cards per sheet: 6.*PDF pages: 4/)).toBeVisible()

  const calibration = await download(page, 'Download calibration sheet')
  const pdf = await getDocument({ data: calibration.bytes, standardFontDataUrl }).promise
  try {
    expect(pdf.numPages).toBe(2)
    const front = (await (await pdf.getPage(1)).getTextContent()).items.flatMap(item => 'str' in item ? [item.str] : [])
    const back = (await (await pdf.getPage(2)).getTextContent()).items.flatMap(item => 'str' in item ? [item.str] : [])
    expect(front).toContain('1A')
    expect(back).toContain('1B')
    expect(front.join(' ')).toContain('100% (actual size)')
    expect(front.join(' ')).toContain('Short edge')
  } finally { await pdf.destroy() }
  const individual = await download(page, 'Download print PDF')
  expect(individual.filename).toBe('flipbeat-cards.zip')
  const zip = new ZipReader(new Uint8ArrayReader(individual.bytes))
  try {
    const files = await zip.getEntries()
    expect(files.map(file => file.filename)).toEqual(['page-001-front.pdf', 'page-002-back.pdf', 'page-003-front.pdf', 'page-004-back.pdf'])
    for (const [index, file] of files.entries()) {
      if (file.directory) throw new Error('Unexpected directory')
      const bytes = await file.getData(new Uint8ArrayWriter())
      const doc = await PDFDocument.load(bytes)
      expect(doc.getPageCount()).toBe(1)
      expect(doc.getPage(0).getWidth()).toBeCloseTo(points(215.9))
      if (index === 0 || index === 2) {
        const single = await getDocument({ data: bytes.slice() }).promise
        try {
          const image = await raster(single, 1)
          const qr = image.getImageData(Math.round(points(25) * 2), Math.round(points(25) * 2), 215, 245)
          expect(jsQR(qr.data, qr.width, qr.height)?.data).toBe(`FLIPBEAT-V1|S:${trackId(index === 0 ? 1 : 7)}`)
        } finally { await single.destroy() }
      }
      if (index === 3) {
        const last = await getDocument({ data: bytes }).promise
        try {
          const back = await raster(last, 1)
          expect(pixel(back, 16, 12)).toEqual([255, 255, 255])
          expect(pixel(back, 16, 201)).toEqual([53, 62, 233])
          expect(pixel(back, 158, 130)).toEqual([255, 255, 255])
          expect(pixel(back, 16, 130)).toEqual([53, 62, 233])
        } finally { await last.destroy() }
      }
    }
  } finally { await zip.close() }
})

test('a tight calibration layout keeps the full trim outline', async ({ page }) => {
  await importCards(page, 1)
  for (const [field, value] of [['Paper width (mm)', '69'], ['Paper height (mm)', '69'], ['Margin (mm)', '2']]) {
    const input = page.getByLabel(field, { exact: true })
    await input.fill(value)
    await input.blur()
  }
  const { bytes } = await download(page, 'Download calibration sheet')
  const pdf = await getDocument({ data: bytes }).promise
  try {
    expect(pdf.numPages).toBe(2)
    for (const number of [1, 2]) {
      const image = await raster(pdf, number)
      const edge = Math.round(points(67) * 2)
      const center = Math.round(points(34.5) * 2)
      const trim = image.getImageData(center - 2, edge - 2, 4, 5).data
      expect(trim.some((value, index) => index % 4 !== 3 && value < 150)).toBe(true)
    }
  } finally { await pdf.destroy() }
})

test('verify every V1 QR in the restored 300-card PDF and the mirrored back slots', async ({ page }) => {
  test.setTimeout(240_000)
  const external: string[] = []
  page.on('request', request => {
    if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url())
  })
  await importCards(page, 300)
  async function setTrialPrintSettings(tab: Page) {
    for (const [field, value] of [['Margin (mm)', '11'], ['Gap (mm)', '3']]) {
      const input = tab.getByLabel(field, { exact: true })
      await input.fill(value)
      await input.blur()
    }
  }
  await setTrialPrintSettings(page)
  await page.getByRole('button', { name: 'Back to cards' }).click()
  await page.getByLabel('Card colors').selectOption('dusk')
  await expect(page.getByText('Saved locally')).toBeVisible()
  const archive = await download(page, 'Download .flipbeat backup')
  const clean = await page.context().browser()!.newContext({ locale: 'en-US' })
  try {
    const restored = await clean.newPage()
    restored.on('request', request => {
      if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== '127.0.0.1') external.push(request.url())
    })
    await restored.goto(page.url())
    await restored.getByLabel('Restore .flipbeat backup').setInputFiles({
      name: 'print.flipbeat', mimeType: 'application/zip', buffer: Buffer.from(archive.bytes),
    })
    await restored.getByRole('button', { name: 'Print review' }).click()
    await expect(restored.getByLabel('Gap (mm)')).toHaveValue('3')
    await expect(restored.getByLabel('Margin (mm)')).toHaveValue('11')
    await expect(restored.getByText('Spotify: 300 / 300')).toBeVisible()
    await expect(restored.getByText(/Sheets: 38.*PDF pages: 76/)).toBeVisible()
    const { bytes } = await download(restored, 'Download print PDF')
    const pdf = await getDocument({ data: bytes }).promise
    try {
      expect(pdf.numPages).toBe(76)
      let lastAnswer: Uint8ClampedArray | undefined
      for (let index = 0; index < 38; index += 1) {
        const front = await raster(pdf, 2 * index + 1)
        const back = await raster(pdf, 2 * index + 2)
        const placed = Math.min(8, 300 - index * 8)
        for (let slot = 0; slot < 8; slot += 1) {
          const x = 11 + slot % 2 * 68
          const y = 11 + Math.floor(slot / 2) * 68
          const present = slot < placed
          if (present) expect(decodeCard(front, x, y)).toBe(`FLIPBEAT-V1|S:${trackId(index * 8 + slot + 1)}`)
          else expect(pixel(front, x + 1, y + 1)).toEqual([255, 255, 255])
          expect(pixel(back, 210 - x - 65 + 1, y + 1)).toEqual(present ? [47, 31, 62] : [255, 255, 255])
        }
        if (index === 37) lastAnswer = answerPixels(back, 66, 79)
      }
      // Print the final answer in a separate edition, in the same physical slot,
      // compare its artwork; checking the colors alone cannot detect swapped answers.
      const reference = await clean.newPage()
      await importCards(reference, 4)
      await setTrialPrintSettings(reference)
      await reference.getByRole('button', { name: 'Back to cards' }).click()
      await reference.getByLabel('Card colors').selectOption('dusk')
      await reference.getByRole('listitem').nth(3).getByRole('button').click()
      await reference.getByLabel('Title').fill('Été 300')
      await reference.getByLabel('Artist').fill('Noël 300')
      await reference.getByLabel('Release year').fill('1999')
      await reference.getByRole('button', { name: 'Print review' }).click()
      const referencePdf = await getDocument({ data: (await download(reference, 'Download print PDF')).bytes }).promise
      try {
        const expected = answerPixels(await raster(referencePdf, 2), 66, 79)
        const different = expected.reduce((count, value, index) => count + Number(Math.abs(value - lastAnswer![index]) > 2), 0)
        expect(different / expected.length).toBeLessThan(0.001)
      } finally { await referencePdf.destroy(); await reference.close() }
    } finally { await pdf.destroy() }
  } finally { await clean.close() }
  expect(external).toEqual([])
})
