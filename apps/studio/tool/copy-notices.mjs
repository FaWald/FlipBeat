import { copyFile, mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const bundledPackages = [
  '@fontsource-variable/dm-sans',
  '@fontsource-variable/space-grotesk',
  '@pdf-lib/standard-fonts',
  '@pdf-lib/upng',
  '@zip.js/zip.js',
  'dexie',
  'jsqr',
  'lucide-react',
  'pako',
  'pdf-lib',
  'pdfjs-dist',
  'react',
  'react-dom',
  'scheduler',
  'tslib',
]

await copyFile('../../LICENSE', 'dist/LICENSE')
for (const name of bundledPackages) {
  const source = join('node_modules', name)
  const destination = join('dist', 'third-party-notices', name)
  const notices = (await readdir(source)).filter(file => /^(?:LICENSE|NOTICE|COPYING)(?:\..*)?$/i.test(file))
  if (!notices.length) throw new Error(`Missing license notice for ${name}`)
  await mkdir(destination, { recursive: true })
  for (const file of notices) {
    await copyFile(join(source, file), join(destination, file))
  }
}

// The npm tarball omits the license file from the upstream repository.
const qrNotices = join('dist', 'third-party-notices', 'qrcode-generator')
await mkdir(qrNotices, { recursive: true })
await copyFile('tool/notices/qrcode-generator-LICENSE', join(qrNotices, 'LICENSE'))
