import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'

async function watchExternalRequests(page: Page) {
  const origin = new URL(test.info().project.use.baseURL!).origin
  const external: string[] = []
  page.context().on('request', request => {
    const url = new URL(request.url())
    if ((url.protocol === 'https:' || url.protocol === 'http:') && url.origin !== origin) external.push(url.href)
  })
  await page.route('**/*', route => {
    const url = route.request().url()
    if (new URL(url).origin === origin) return route.continue()
    return route.abort()
  })
  return external
}

test('Studio serves its assets and reopens a locally saved draft', async ({ page }) => {
  const external = await watchExternalRequests(page)

  await page.goto('/')
  await expect.poll(() => page.locator('img[src="/mark.svg"]')
    .evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0)
  await page.getByLabel('Edition name').fill('Package smoke test')
  await page.getByRole('button', { name: 'Create edition' }).click()
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByLabel('Title').fill('Synthetic draft')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Package smoke test/ }).click()
  await expect(page.getByLabel('Title')).toHaveValue('Synthetic draft')
  await expect(page.getByRole('listitem')).toContainText('Draft')
  expect(external).toEqual([])
})

test('packaged Studio loads its PDF worker and exports without leaving its origin', async ({ page }) => {
  const external = await watchExternalRequests(page)
  const worker = page.waitForResponse(response => /\/pdf\.worker[^/]*\.mjs$/.test(new URL(response.url()).pathname))
  await page.goto('/')
  if (process.env.STUDIO_TEST_URL) {
    const notice = await page.request.get('/third-party-notices/pdfjs-dist/LICENSE', { maxRedirects: 0 })
    expect(notice.ok()).toBe(true)
    expect(await notice.text()).toContain('Apache License')
  }
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await page.getByLabel('CSV file').setInputFiles({
    name: 'synthetic.csv', mimeType: 'text/csv',
    buffer: Buffer.from('title,artist,releaseYear,songLink\nExample,Artist,1984,https://open.spotify.com/track/0123456789abcdefghijAB\n'),
  })
  await page.getByLabel('Edition name').fill('Package print test')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await page.getByRole('button', { name: 'Print review' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download print PDF' }).click()
  const response = await worker
  expect(response.ok()).toBe(true)
  expect(response.headers()['content-type']).toMatch(/javascript/)
  const file = await download
  expect(file.suggestedFilename()).toBe('flipbeat-cards.pdf')
  expect((await readFile(await file.path())).subarray(0, 5).toString()).toBe('%PDF-')
  expect(external).toEqual([])
})
