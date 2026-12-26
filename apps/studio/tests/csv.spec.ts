import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const link = 'https://open.spotify.com/track/0123456789abcdefghijAB'
const header = 'title,artist,releaseYear,songLink'

async function upload(page: Page, csv: string) {
  await page.getByLabel('CSV file').setInputFiles({
    name: 'music.csv', mimeType: 'text/csv', buffer: Buffer.from(csv),
  })
}

test('review corrections and duplicates without dropping drafts or exporting formulas', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, `${header},kind,originalReleaseYear\r\n"Été, ""Live""",Art,2020,${link},track,1984\r\nDuplicate,Art,1984,${link.replace('/track/', '/intl-de/track/')}?si=share,track,\r\n"=A1","First\nLast",,,track,\r\nInterview,Host,2020,,podcast,\r\nBroken,Art,1984,,track,,extra\r\nBad"quote,,,${link},track,\r\nCollection,Art,1984,https://open.spotify.com/playlist/abc,track,\r\n\r\n`)
  await expect(page.getByText('Unsupported entry type')).toBeVisible()
  await expect(page.getByText('Unexpected columns')).toBeVisible()
  await expect(page.getByText('Invalid quoting in this CSV record')).toBeVisible()
  const first = page.getByRole('row', { name: /^2 / })
  const second = page.getByRole('row', { name: /^3 / })
  await expect(first.getByLabel('Title')).toHaveValue('Été, "Live"')
  await expect(first.getByLabel('Release year')).toHaveValue('1984')
  await first.getByLabel('Release year').fill('1985')
  await expect(second.getByText('Duplicate song link')).toBeVisible()
  await second.getByLabel('Include row 3').uncheck()
  const playlist = page.getByRole('row', { name: /^8 / })
  await expect(playlist.getByText('Use a full Spotify or Apple Music track link.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download reviewed CSV' })).toBeDisabled()
  await playlist.getByLabel('Include row 8').uncheck()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download reviewed CSV' }).click()
  const download = await downloading
  const exported = await readFile(await download.path(), 'utf8')
  expect(exported).toContain(`"Été, ""Live""","Art","1985","${link}"`)
  expect(exported).toContain(`"'=A1","First\nLast"`)
  expect(exported).not.toContain('Duplicate')
  await upload(page, exported)
  await expect(page.getByRole('row', { name: /^3 / }).getByLabel('Title')).toHaveValue('=A1')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { name: /Create your first edition/ })).toBeVisible()
})

test('save 300 reviewed rows in order and compare a new import with the existing edition', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const tracks = Array.from({ length: 300 }, (_, index) =>
    `Track ${index + 1},Artist,1984,https://open.spotify.com/track/${String(index).padStart(22, '0')}`,
  )
  await upload(page, [header, ...tracks].join('\r\n'))
  await page.getByLabel('Edition name').fill('Compilation')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByRole('heading', { name: 'Cards · 300' })).toBeVisible()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Compilation/ }).click()
  const cards = page.getByRole('listitem')
  await expect(cards).toHaveCount(300)
  await expect(cards.getByRole('button')).toHaveText(
    tracks.map((_, index) => new RegExp(`^${String(index + 1).padStart(2, '0')}\\s*Track ${index + 1}\\s*Artist$`)),
  )
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, `${header}\n${tracks[0]}\nIncomplete,Artist,,`)
  await page.getByLabel('Compare duplicates with').selectOption({ label: 'Compilation' })
  await expect(page.getByText('Duplicate song link')).toBeVisible()
  await page.getByRole('row', { name: /^2 / }).getByLabel('Include row 2').uncheck()
  await page.getByLabel('Edition name').fill('Review')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByRole('heading', { name: 'Cards · 1' })).toBeVisible()
  await expect(cards.last()).toContainText('Draft')
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('button', { name: /Compilation/ }).click()
  await expect(page.getByRole('heading', { name: 'Cards · 300' })).toBeVisible()
})
