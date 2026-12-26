import { expect, test } from '@playwright/test'

test('Studio serves its assets and reopens a locally saved draft', async ({ page }) => {
  const origin = new URL(test.info().project.use.baseURL!).origin
  const external: string[] = []
  await page.route('**/*', route => {
    const url = route.request().url()
    if (new URL(url).origin === origin) return route.continue()
    external.push(url)
    return route.abort()
  })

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
