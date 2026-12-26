const maxLogoBytes = 256 * 1024
const maxLogoSize = 512
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]

export async function readEditionLogo(input: Blob): Promise<Blob | undefined> {
  if (input.size < 33 || input.size > maxLogoBytes) return
  const header = new DataView(await input.slice(0, 24).arrayBuffer())
  if (!pngSignature.every((byte, index) => byte === header.getUint8(index))) return
  const width = header.getUint32(16)
  const height = header.getUint32(20)
  if (!width || !height || width > maxLogoSize || height > maxLogoSize) return
  const png = input.slice(0, input.size, 'image/png')
  try {
    const bitmap = await createImageBitmap(png)
    const matches = bitmap.width === width && bitmap.height === height
    bitmap.close()
    return matches ? png : undefined
  } catch {
    return undefined
  }
}
