import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { TextReader, TextWriter, Uint8ArrayReader, Uint8ArrayWriter, ZipReader, ZipWriter } from '@zip.js/zip.js'

async function restore(page: Page, buffer: Buffer) {
  await page.getByLabel('Restore .flipbeat backup').setInputFiles({
    name: 'edition.flipbeat', mimeType: 'application/zip', buffer,
  })
}

test('download, restore and keep an editable backup independent', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByLabel('Edition name').fill('Midnight')
  await page.getByRole('button', { name: 'Create edition' }).click()
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByLabel('Title').fill('Été')
  await page.getByLabel('Artist').fill('Artist')
  await page.getByLabel('Release year').fill('1984')
  await page.getByLabel('Song link', { exact: true }).fill('https://open.spotify.com/track/0123456789abcdefghijAB')
  await page.getByLabel('Additional link').fill('https://music.apple.com/at/song/example/456')
  await page.getByRole('checkbox', { name: 'Both links point to the same recording' }).check()
  await page.getByLabel('Card colors').selectOption({ label: 'Dusk' })
  const png = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 8
    const paint = canvas.getContext('2d')!
    paint.fillStyle = '#ffee33'
    paint.fillRect(0, 0, 8, 8)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await page.getByLabel('Shareable PNG logo').setInputFiles({
    name: 'mark.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64'),
  })
  await expect(page.getByRole('img', { name: 'Edition logo' })).toBeVisible()
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByLabel('Title').fill('Draft')
  await page.getByRole('button', { name: 'Print review' }).click()
  await page.getByRole('checkbox', { name: 'Apple Music' }).check()
  await page.getByRole('checkbox', { name: 'Include Draft' }).uncheck()
  await page.getByRole('button', { name: 'Back to cards' }).click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download .flipbeat backup' }).click()
  const archive = await pending
  expect(archive.suggestedFilename()).toMatch(/\.flipbeat$/)
  const buffer = await readFile(await archive.path())

  const clean = await browser.newContext()
  try {
    const restored = await clean.newPage()
    await restored.goto('/')
    await restored.getByRole('button', { name: 'English' }).click()
    await restore(restored, buffer)
    await expect(restored.getByRole('heading', { name: 'Midnight' })).toBeVisible()
    await expect(restored.getByLabel('Title')).toHaveValue('Été')
    await expect(restored.getByLabel('Card colors')).toHaveValue('dusk')
    await expect(restored.getByRole('figure', { name: 'Scannable side' })).toHaveCSS('background-color', 'rgb(47, 31, 62)')
    await expect(restored.getByRole('img', { name: 'Edition logo' })).toBeVisible()
    await restored.getByRole('button', { name: 'Print review' }).click()
    await expect(restored.getByLabel('Print mode')).toHaveValue('automaticDuplex')
    await expect(restored.getByRole('checkbox', { name: 'Apple Music' })).toBeChecked()
    await expect(restored.getByText('Paper: 210 × 297 mm · Card size: 65 × 65 mm')).toBeVisible()
    await expect(restored.getByRole('checkbox', { name: 'Include Draft' })).not.toBeChecked()
    await expect(restored.getByText('Ready for printing')).toBeVisible()
    await restored.getByRole('checkbox', { name: 'Include Draft' }).check()
    await expect(restored.getByText('Printing blocked')).toBeVisible()
  } finally {
    await clean.close()
  }

  await page.getByRole('button', { name: 'All editions' }).click()
  await restore(page, buffer)
  await expect(page.getByRole('heading', { name: 'Midnight (copy)' })).toBeVisible()
  await page.getByLabel('Release year').fill('1999')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('article', { name: 'Midnight', exact: true }).getByRole('button', { name: /Midnight/ }).click()
  await expect(page.getByLabel('Release year')).toHaveValue('1984')
})

test('download v2 only for settings older Studio versions cannot restore', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Edition name').fill('Backup versions')
  await page.getByRole('button', { name: 'Create edition' }).click()
  await page.getByRole('button', { name: 'Add card' }).click()

  async function expectVersion(schemaVersion: number) {
    const pending = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download .flipbeat backup' }).click()
    const archive = await pending
    const zip = new ZipReader(new Uint8ArrayReader(await readFile(await archive.path())))
    try {
      const entries = await zip.getEntries()
      const manifest = entries.find(entry => entry.filename === 'manifest.json')
      if (!manifest || manifest.directory) throw new Error('Missing backup manifest')
      expect(JSON.parse(await manifest.getData(new TextWriter()))).toMatchObject({ schemaVersion })
      if (schemaVersion === 1) {
        const settings = entries.find(entry => entry.filename === 'print/settings.json')
        if (!settings || settings.directory) throw new Error('Missing backup print settings')
        expect(JSON.parse(await settings.getData(new TextWriter()))).not.toHaveProperty('mode')
      }
    } finally { await zip.close() }
  }

  for (const [mode, version] of [['manualDuplex', 2], ['separateSheets', 2], ['automaticDuplex', 1]] as const) {
    await page.getByRole('button', { name: 'Print review' }).click()
    await page.getByLabel('Print mode').selectOption(mode)
    await page.getByRole('button', { name: 'Back to cards' }).click()
    await expectVersion(version)
  }

  await page.getByLabel('Card colors').selectOption('monochrome')
  await expectVersion(2)
})

test('reject malformed, unsupported and oversized backups without changing the library', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Edition name').fill('Original')
  await page.getByRole('button', { name: 'Create edition' }).click()
  await page.getByRole('button', { name: 'All editions' }).click()
  await restore(page, Buffer.from('not a ZIP'))
  await expect(page.getByRole('alert')).toContainText('Could not restore')
  const writer = new ZipWriter(new Uint8ArrayWriter(), { level: 0 })
  await writer.add('manifest.json', new TextReader('{"schemaVersion":3}'))
  await restore(page, Buffer.from(await writer.close()))
  await expect(page.getByRole('alert')).toContainText('Unsupported .flipbeat version')
  const unexpected = new ZipWriter(new Uint8ArrayWriter(), { level: 0 })
  await unexpected.add('manifest.json', new TextReader('{"schemaVersion":1}'))
  await unexpected.add('extra.txt', new TextReader('Unexpected content'))
  await restore(page, Buffer.from(await unexpected.close()))
  await expect(page.getByRole('alert')).toContainText('Could not restore')
  await restore(page, Buffer.alloc(4 * 1024 * 1024 + 1))
  await expect(page.getByRole('alert')).toContainText('4 MB')
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('article', { name: 'Original' })).toBeVisible()
})
