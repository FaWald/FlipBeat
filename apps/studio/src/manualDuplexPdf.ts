import { PDFName, type PDFDocument } from 'pdf-lib'

function savePass(pass: PDFDocument) {
  pass.catalog.set(PDFName.of('PageLabels'), pass.context.obj({ Nums: [0, { S: PDFName.of('D') }] }))
  return pass.save()
}

export async function packageManualDuplex(
  fronts: PDFDocument,
  backs: PDFDocument,
  verifyFronts: (bytes: Uint8Array) => Promise<void>,
) {
  const frontBytes = await savePass(fronts)
  await verifyFronts(frontBytes)
  const { BlobWriter, Uint8ArrayReader, ZipWriter } = await import('@zip.js/zip.js')
  const zip = new ZipWriter(new BlobWriter('application/zip'), { level: 0, useWebWorkers: false })
  await zip.add('fronts.pdf', new Uint8ArrayReader(frontBytes))
  await zip.add('backs.pdf', new Uint8ArrayReader(await savePass(backs)))
  return zip.close()
}
