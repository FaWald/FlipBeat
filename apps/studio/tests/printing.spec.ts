import { expect, test } from '@playwright/test'

const spotify = 'https://open.spotify.com/track/0123456789abcdefghijAB'
const apple = 'https://music.apple.com/at/album/example/123?i=456'

test('check both target services and keep explicitly excluded cards editable', async ({ page }) => {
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
  await page.getByLabel('Additional link').fill('https://spotify.link/example')
  await expect(page.getByText('Use a full Spotify or Apple Music track link.')).toBeVisible()
  await page.getByLabel('Additional link').fill(apple)
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByText('Confirm that the links point to the same recording.')).toBeVisible()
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
})

test('identify all 20 cards without Apple Music in a 300-card edition', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const rows = Array.from({ length: 300 }, (_, index) =>
    `Track ${index + 1},Artist,1984,https://music.apple.com/at/song/example/${index + 1}`,
  )
  for (let index = 280; index < rows.length; index += 1) {
    rows[index] = `Track ${index + 1},Artist,1984,${spotify}`
  }
  await page.getByLabel('CSV file').setInputFiles({
    name: 'music.csv', mimeType: 'text/csv',
    buffer: Buffer.from(['title,artist,releaseYear,songLink', ...rows].join('\n')),
  })
  await page.getByLabel('Edition name').fill('Volume I')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
  await page.getByRole('checkbox', { name: 'Apple Music' }).check()
  await page.getByRole('checkbox', { name: 'Spotify' }).uncheck()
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
