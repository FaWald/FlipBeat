import qrcode from 'qrcode-generator'

const quietZone = 4

// Byte capacities at error correction M, ISO/IEC 18004 versions 1–5.
export function v1QrSize(payload: string) {
  const version = [14, 26, 42, 62, 84].findIndex(capacity => payload.length <= capacity) + 1
  return version ? 17 + 4 * version + 2 * quietZone : Infinity
}

export function qrSymbol(payload: string) {
  const qr = qrcode(0, 'M')
  qr.addData(payload)
  qr.make()
  const modules = qr.getModuleCount()
  const runs: { x: number; y: number; length: number }[] = []
  for (let y = 0; y < modules; y += 1) {
    for (let x = 0; x < modules;) {
      if (!qr.isDark(y, x)) {
        x += 1
        continue
      }
      const start = x
      while (x < modules && qr.isDark(y, x)) x += 1
      runs.push({ x: start + quietZone, y: y + quietZone, length: x - start })
    }
  }
  return {
    size: modules + 2 * quietZone,
    path: runs.map(({ x, y, length }) => `M${x} ${y}h${length}v1h-${length}z`).join(' '),
  }
}
