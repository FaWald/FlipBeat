import { readFile } from 'node:fs/promises'
import { createCanvas, loadImage, type ImageData } from '@napi-rs/canvas'
import { expect, test, type Page } from '@playwright/test'
import { Uint8ArrayReader, Uint8ArrayWriter, ZipReader } from '@zip.js/zip.js'
import jsQR from 'jsqr'
import { getDocument, type PDFDocumentProxy } from 'pdfjs-dist/legacy/build/pdf.mjs'

const trackId = '0123456789abcdefghijAB'
const payload = `FLIPBEAT-V1|S:${trackId}`
const white = [255, 255, 255]
const black = [0, 0, 0]
const points = (mm: number) => mm * 72 / 25.4

async function createEdition(page: Page) {
  await page.goto('/')
  await page.getByLabel('Edition name').fill('Home printing')
  await page.getByRole('button', { name: 'Create edition' }).click()
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByLabel('Title').fill('Example')
  await page.getByLabel('Artist').fill('Artist')
  await page.getByLabel('Release year').fill('1984')
  await page.getByLabel('Song link', { exact: true }).fill(`https://open.spotify.com/track/${trackId}`)
  await page.getByLabel('Layout').selectOption('stack')
}

async function previewFace(page: Page, name: string) {
  const face = page.getByRole('figure', { name }).locator('.rendered-face')
  const image = await loadImage(await face.screenshot())
  const context = createCanvas(image.width, image.height).getContext('2d')
  context.drawImage(image, 0, 0)
  return context.getImageData(0, 0, image.width, image.height)
}

function pixel(image: ImageData, x: number, y: number) {
  const index = (Math.floor(y * image.height) * image.width + Math.floor(x * image.width)) * 4
  return Array.from(image.data.slice(index, index + 3))
}

function expectGrayscale(image: ImageData, inset = 0) {
  for (let y = inset; y < image.height - inset; y += 1) {
    for (let x = inset; x < image.width - inset; x += 1) {
      const i = (y * image.width + x) * 4
      if (image.data[i] !== image.data[i + 1] || image.data[i] !== image.data[i + 2]) {
        throw new Error(`Colored pixel at (${x}, ${y}): ${image.data.slice(i, i + 3)}`)
      }
    }
  }
}

function expectQr(image: ImageData) {
  expect(pixel(image, 0.265, 0.288)).toEqual(white) // Quiet zone beside the top-left finder.
  expect(pixel(image, 0.288, 0.288)).toEqual(black)
  expect(jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data).toBe(payload)
}

test('preview both faces in black and white with a readable QR code', async ({ page }) => {
  await createEdition(page)
  const colors = page.getByLabel('Card colors')
  await expect(colors.getByRole('option', { name: 'Paper' })).toBeAttached()
  await colors.selectOption({ label: 'Black and white' })

  const front = await previewFace(page, 'Scannable side')
  const back = await previewFace(page, 'Answer side')
  for (const face of [front, back]) {
    expect(pixel(face, 0.1, 0.12)).toEqual(white)
    expect(pixel(face, 0.025, 0.5)).toEqual(black)
    expectGrayscale(face, 16) // The browser rounds the outer corners of the preview.
  }
  expectQr(front)

  await page.getByRole('button', { name: 'Deutsch' }).click()
  await expect(page.getByRole('option', { name: 'Schwarzweiß', selected: true })).toBeAttached()
})

async function uploadLogo(page: Page) {
  const logo = createCanvas(32, 16)
  const context = logo.getContext('2d')
  context.fillStyle = '#ce154e'
  context.fillRect(0, 0, 8, 16)
  context.fillStyle = '#ffe841'
  context.fillRect(16, 0, 8, 16)
  context.globalAlpha = 0.5
  context.fillStyle = '#ce154e'
  context.fillRect(24, 0, 8, 16)
  const buffer = logo.toBuffer('image/png')
  await page.getByLabel('Shareable PNG logo').setInputFiles({ name: 'mark.png', mimeType: 'image/png', buffer })
  await expect(page.getByRole('button', { name: 'Remove logo' })).toBeVisible()
  return buffer
}

function expectMonochromeLogo(image: ImageData) {
  expect(pixel(image, 0.41, 0.12)).toEqual(black)
  expect(pixel(image, 0.47, 0.12)).toEqual(white) // Transparent strip.
  expect(pixel(image, 0.53, 0.12)).toEqual(white) // Light, opaque strip.
  const [shaded] = pixel(image, 0.59, 0.12)
  expect(shaded).toBeGreaterThan(120)
  expect(shaded).toBeLessThan(136)
}

async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name, exact: true }).click()
  const file = await pending
  return readFile(await file.path())
}

async function pdfFace(pdf: PDFDocumentProxy, number: number, x: number, y: number) {
  const page = await pdf.getPage(number)
  const viewport = page.getViewport({ scale: 2 })
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height))
  const context = canvas.getContext('2d')
  await page.render({ canvasContext: context as unknown as CanvasRenderingContext2D,
    canvas: canvas as unknown as HTMLCanvasElement, viewport }).promise
  page.cleanup()
  const edge = Math.floor(points(65) * 2)
  return context.getImageData(Math.round(points(x) * 2), Math.round(points(y) * 2), edge, edge)
}

test('print the same black and white artwork as the preview, including a transparent custom logo', async ({ page }) => {
  await createEdition(page)
  await uploadLogo(page)
  await page.getByLabel('Card colors').selectOption({ label: 'Black and white' })
  expectMonochromeLogo(await previewFace(page, 'Scannable side'))

  await page.getByRole('button', { name: 'Print review' }).click()
  const bytes = await download(page, 'Download print PDF')
  const pdf = await getDocument({ data: new Uint8Array(bytes) }).promise
  try {
    const front = await pdfFace(pdf, 1, 10, 10)
    const back = await pdfFace(pdf, 2, 135, 10)
    for (const face of [front, back]) {
      expect(pixel(face, 0.1, 0.12)).toEqual(white)
      expect(pixel(face, 0.025, 0.5)).toEqual(black)
      expectGrayscale(face)
    }
    expectMonochromeLogo(front)
    expectQr(front)
  } finally { await pdf.destroy() }
})

test('keep the edition palette and original logo after reloading and restoring a backup', async ({ page, browser }) => {
  await createEdition(page)
  const originalLogo = await uploadLogo(page)
  const colors = page.getByLabel('Card colors')
  await colors.selectOption({ label: 'Black and white' })
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Home printing/ }).click()
  await expect(colors).toHaveValue('monochrome')
  const backup = await download(page, 'Download .flipbeat backup')

  const clean = await browser.newContext({ locale: 'en-US' })
  try {
    const restored = await clean.newPage()
    await restored.goto(page.url())
    await restored.getByLabel('Restore .flipbeat backup').setInputFiles({
      name: 'home-printing.flipbeat', mimeType: 'application/zip', buffer: backup,
    })
    await expect(restored.getByLabel('Card colors')).toHaveValue('monochrome')
    expectMonochromeLogo(await previewFace(restored, 'Scannable side'))
    await restored.getByLabel('Card colors').selectOption({ label: 'Paper' })
    const front = await previewFace(restored, 'Scannable side')
    expect(pixel(front, 0.41, 0.12)).toEqual([206, 21, 78])
    expect(pixel(front, 0.53, 0.12)).toEqual([255, 232, 65])

    const exported = await download(restored, 'Download .flipbeat backup')
    const zip = new ZipReader(new Uint8ArrayReader(exported))
    try {
      const logo = (await zip.getEntries()).find(file => file.filename === 'assets/logo.png')
      if (!logo || logo.directory) throw new Error('Missing source logo in restored backup')
      expect(Buffer.from(await logo.getData(new Uint8ArrayWriter()))).toEqual(originalLogo)
    } finally { await zip.close() }
  } finally { await clean.close() }
})
