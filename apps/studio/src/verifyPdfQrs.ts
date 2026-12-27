import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import jsQR from 'jsqr'

export type PdfQr = { page: number; x: number; y: number; size: number; payload: string; card: string }

export async function verifyPdfQrs(bytes: Uint8Array, codes: PdfQr[]) {
  GlobalWorkerOptions.workerSrc = worker
  const task = getDocument({ data: bytes.slice(), useWasm: false, isEvalSupported: false })
  try {
    const document = await task.promise
    const canvas = window.document.createElement('canvas')
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    const scale = 150 / 72
    const pages = new Map<number, PdfQr[]>()
    for (const code of codes) {
      const entries = pages.get(code.page)
      if (entries) entries.push(code)
      else pages.set(code.page, [code])
    }
    for (const [number, entries] of pages) {
      const page = await document.getPage(number)
      const viewport = page.getViewport({ scale })
      const width = Math.ceil(viewport.width)
      const height = Math.ceil(viewport.height)
      const tileSize = width * height <= 12_000_000 ? Math.max(width, height) : 2000
      const tiles = new Map<string, { x: number; y: number; width: number; height: number; codes: PdfQr[] }>()
      for (const entry of entries) {
        const x = Math.floor(entry.x * scale / tileSize) * tileSize
        const y = Math.floor(entry.y * scale / tileSize) * tileSize
        const key = `${x},${y}`
        const tile = tiles.get(key) ?? { x, y, width: 0, height: 0, codes: [] }
        tile.width = Math.max(tile.width, Math.ceil((entry.x + entry.size) * scale) - x)
        tile.height = Math.max(tile.height, Math.ceil((entry.y + entry.size) * scale) - y)
        tile.codes.push(entry)
        tiles.set(key, tile)
      }
      for (const tile of tiles.values()) {
        canvas.width = tile.width
        canvas.height = tile.height
        await page.render({ canvas, canvasContext: context, viewport, transform: [1, 0, 0, 1, -tile.x, -tile.y] }).promise
        for (const entry of tile.codes) {
          const x = Math.floor(entry.x * scale)
          const y = Math.floor(entry.y * scale)
          const width = Math.ceil((entry.x + entry.size) * scale) - x
          const height = Math.ceil((entry.y + entry.size) * scale) - y
          const image = context.getImageData(x - tile.x, y - tile.y, width, height)
          if (jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data !== entry.payload) return entry.card
        }
      }
      page.cleanup()
    }
  } finally {
    await task.destroy()
  }
}
