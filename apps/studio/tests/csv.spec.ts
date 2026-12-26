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
  await upload(page, `${header},kind,originalReleaseYear\r\n"Été, ""Live""",Art,2020,${link},track,1984\r\nDuplicate,Art,1984,${link}?si=share,track,\r\n"=A1","First\nLast",,,track,\r\nInterview,Host,2020,,podcast,\r\nBroken,Art,1984,,track,,extra`)
  await expect(page.getByText('Unsupported entry type')).toBeVisible()
  await expect(page.getByText('Unexpected columns')).toBeVisible()
  const first = page.getByRole('row', { name: /^2 / })
  const second = page.getByRole('row', { name: /^3 / })
  await expect(first.getByLabel('Title')).toHaveValue('Été, "Live"')
  await expect(first.getByLabel('Release year')).toHaveValue('1984')
  await first.getByLabel('Release year').fill('1985')
  await expect(second.getByText('Duplicate song link')).toBeVisible()
  await second.getByLabel('Include row').uncheck()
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
  await expect(cards.first()).toContainText('Track 1')
  await expect(cards.last()).toContainText('Track 300')
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, `${header}\n${tracks[0]}\nIncomplete,Artist,,`)
  await page.getByLabel('Import into').selectOption({ label: 'Compilation' })
  await expect(page.getByText('Duplicate song link')).toBeVisible()
  await page.getByRole('row', { name: /^2 / }).getByLabel('Include row').uncheck()
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByRole('heading', { name: 'Cards · 301' })).toBeVisible()
  await expect(cards.last()).toContainText('Draft')
})
