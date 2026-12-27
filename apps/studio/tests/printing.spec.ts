import { expect, test } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { TextReader, Uint8ArrayWriter, ZipWriter } from '@zip.js/zip.js'

const spotify = 'https://open.spotify.com/track/0123456789abcdefghijAB'
const apple = 'https://music.apple.com/at/album/example/123?i=456'

test('check both target services and keep explicitly excluded cards editable', async ({ page }) => {
  const origin = new URL(test.info().project.use.baseURL!).origin
  const external: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if ((url.protocol === 'https:' || url.protocol === 'http:') && url.origin !== origin) external.push(url.href)
  })
  await page.goto('/')
  await page.getByLabel('Edition name').fill('Evening set')
  await page.getByRole('button', { name: 'Create edition' }).click()
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByLabel('Title').fill('Example')
  await page.getByLabel('Artist').fill('Example Artist')
  await page.getByLabel('Release year').fill('1984')
  await page.getByLabel('Song link', { exact: true }).fill(`${spotify}?si=share`)
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByText('Ready for printing')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Apple Music' }).check()
  await expect(page.getByText('Apple Music: 0 / 1')).toBeVisible()
  await page.getByRole('button', { name: 'Edit Example' }).click()
  await page.getByLabel('Additional link').fill('https://spotify.link/unresolved')
  await expect(page.getByText('Use a full Spotify or Apple Music track link.')).toBeVisible()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Evening set/ }).click()
  await expect(page.getByLabel('Additional link')).toHaveValue('')
  await expect(page.getByText('Use a full Spotify or Apple Music track link.')).toBeVisible()
  for (const invalid of ['https://spotify.link/example', 'https://open.spotify.com/playlist/example',
    'https://music.apple.com/at/album/example/123', `${apple}&i=789`]) {
    await page.getByLabel('Additional link').fill(invalid)
    await expect(page.getByText('Use a full Spotify or Apple Music track link.')).toBeVisible()
  }
  await page.getByLabel('Additional link').fill(apple)
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByText('Confirm that the links point to the same recording.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download print PDF' })).toBeDisabled()
  await page.getByRole('button', { name: 'Edit Example' }).click()
  await page.getByLabel('Both links point to the same recording').check()
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByLabel('Title').fill('Draft only')
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByText('Printing blocked')).toBeVisible()
  await page.getByRole('checkbox', { name: 'Include Draft only' }).uncheck()
  await expect(page.getByText('Ready for printing')).toBeVisible()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Evening set/ }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByRole('checkbox', { name: 'Apple Music' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Include Draft only' })).not.toBeChecked()
  await page.getByRole('checkbox', { name: 'Include Example' }).uncheck()
  await expect(page.getByText('Printing blocked')).toBeVisible()
  expect(external).toEqual([])
})

test('identify all 20 cards without Apple Music in a 300-card edition', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  const cards = Array.from({ length: 300 }, (_, index) => ({
    id: randomUUID(), title: `Track ${index + 1}`, artist: 'Artist', releaseYear: '1984',
    songLink: index < 280 ? `https://music.apple.com/at/song/example/${index + 1}` : spotify,
    additionalLink: '', sameRecording: false, needsLinkReview: false, draft: false,
  }))
  const backup = new ZipWriter(new Uint8ArrayWriter(), { level: 0 })
  for (const [path, value] of Object.entries({
    'manifest.json': { schemaVersion: 1, editionId: randomUUID(), name: 'Volume I' },
    'tracks.json': cards,
    'templates/layout.json': { layout: 'record', colors: 'electric', font: 'display' },
    'print/settings.json': { targets: ['appleMusic'], excludedCards: [] },
  })) {
    await backup.add(path, new TextReader(JSON.stringify(value)))
  }
  await page.getByLabel('Restore .flipbeat backup').setInputFiles({
    name: 'volume.flipbeat', mimeType: 'application/zip', buffer: Buffer.from(await backup.close()),
  })
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByText('Apple Music: 280 / 300')).toBeVisible()
  await expect(page.getByText('Printing blocked')).toBeVisible()
  await expect(page.getByText('Missing target links: Apple Music')).toHaveCount(20)
  await page.getByRole('button', { name: 'Edit Track 300' }).click()
  await page.getByLabel('Song link', { exact: true }).fill(apple)
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByText('Apple Music: 281 / 300')).toBeVisible()
  for (let index = 281; index < 300; index += 1) {
    await page.getByRole('button', { name: `Edit Track ${index}`, exact: true }).click()
    await page.getByLabel('Song link', { exact: true }).fill(`https://music.apple.com/at/song/example/${index}`)
    await page.getByRole('button', { name: 'Print review' }).click()
  }
  await expect(page.getByText('Apple Music: 300 / 300')).toBeVisible()
  await expect(page.getByText('Ready for printing')).toBeVisible()
})
