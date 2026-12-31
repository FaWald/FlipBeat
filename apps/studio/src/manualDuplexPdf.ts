import { PDFDocument, PDFName } from 'pdf-lib'
import type { PdfQr } from './verifyPdfQrs'

export async function packageManualDuplex(
  source: PDFDocument,
  codes: PdfQr[],
  checkQrs: (bytes: Uint8Array, codes: PdfQr[]) => Promise<void>,
) {
  async function savePass(indices: number[]) {
    const pass = await PDFDocument.create()
    const pages = await pass.copyPages(source, indices)
    for (const page of pages) pass.addPage(page)
    pass.catalog.set(PDFName.of('PageLabels'), pass.context.obj({ Nums: [0, { S: PDFName.of('D') }] }))
    return pass.save()
  }

  const indices = source.getPageIndices()
  const fronts = await savePass(indices.filter(index => index % 2 === 0))
  // Fronts on source pages 1, 3, 5, … become pages 1, 2, 3, … in fronts.pdf.
  await checkQrs(fronts, codes.map(code => ({ ...code, page: (code.page + 1) / 2 })))
  const backs = await savePass(indices.filter(index => index % 2 === 1))

  const { BlobWriter, Uint8ArrayReader, ZipWriter } = await import('@zip.js/zip.js')
  const zip = new ZipWriter(new BlobWriter('application/zip'), { level: 0, useWebWorkers: false })
  await zip.add('fronts.pdf', new Uint8ArrayReader(fronts))
  await zip.add('backs.pdf', new Uint8ArrayReader(backs))
  return zip.close()
}
