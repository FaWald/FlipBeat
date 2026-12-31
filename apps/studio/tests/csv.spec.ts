import { readFile } from 'node:fs/promises'
import { TextWriter, Uint8ArrayReader, ZipReader } from '@zip.js/zip.js'
import { expect, test, type Page } from '@playwright/test'

const link = 'https://open.spotify.com/track/0123456789abcdefghijAB'
const header = 'title,artist,releaseYear,songLink'

async function upload(page: Page, csv: string) {
  await page.getByLabel('CSV file').setInputFiles({
    name: 'music.csv', mimeType: 'text/csv', buffer: Buffer.from(csv),
  })
}

test('review, save and round-trip a German Exportify track CSV without network requests', async ({ page }) => {
  const external: string[] = []
  await page.route('**/*', route => {
    const url = route.request().url()
    if (new URL(url).hostname === '127.0.0.1') return route.continue()
    external.push(url)
    return route.abort()
  })
  const secondLink = 'https://open.spotify.com/track/0123456789abcdefghijCD'
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, [
    '\uFEFF"Track-URI";" Track-Name ";"KU\u0308NSTLERNAME(N)";"Veröffentlichungsdatum des Albums";"Hinzugefügt von";"Album-Bild-URL"',
    'spotify:track:0123456789abcdefghijAB;"Über; Nacht";"Björk, MØ";2020-02-29;sample-user;https://example.test/cover.png',
    'spotify:track:0123456789abcdefghijAB;Duplikat;Björk;2020;;',
    'spotify:episode:0123456789abcdefghijCD;Aufnahme;Fünf;1996;;',
  ].join('\r\n'))

  const first = page.getByRole('row', { name: /^2 / })
  const duplicate = page.getByRole('row', { name: /^3 / })
  const unsupported = page.getByRole('row', { name: /^4 / })
  await expect(first.getByLabel('Title')).toHaveValue('Über; Nacht')
  await expect(first.getByLabel('Artist')).toHaveValue('Björk, MØ')
  await expect(first.getByLabel('Song link')).toHaveValue(link)
  await expect(first.getByLabel('Release year')).toHaveValue('2020')
  await expect(first.getByText('The album year may differ from the recording’s original release year. Check or correct it.')).toBeVisible()
  await expect(duplicate.getByText('Duplicate song link')).toBeVisible()
  await expect(unsupported.getByLabel('Release year')).toHaveValue('1996')
  await expect(unsupported.getByLabel('Song link')).toHaveValue('spotify:episode:0123456789abcdefghijCD')
  await expect(unsupported.getByText('Use a full Spotify track link.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download reviewed CSV' })).toBeDisabled()

  await first.getByLabel('Release year').fill('1993')
  await duplicate.getByLabel('Include row 3').uncheck()
  await unsupported.getByLabel('Song link').fill(secondLink)
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download reviewed CSV' }).click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('flipbeat-reviewed.csv')
  const exported = await readFile(await download.path(), 'utf8')
  expect(exported).toContain(`${header},originalReleaseYear,kind`)
  expect(exported).toContain(`"Über; Nacht","Björk, MØ","1993","${link}"`)
  expect(exported).not.toMatch(/Duplikat|sample-user|example\.test/)

  await page.getByLabel('Edition name').fill('Nachts')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Nachts/ }).click()
  await expect(page.getByRole('listitem')).toHaveText([/01.*Über; Nacht.*Björk, MØ/, /02.*Aufnahme.*Fünf/])
  await expect(page.getByLabel('Release year')).toHaveValue('1993')
  await page.getByRole('button', { name: 'Print review' }).click()
  await expect(page.getByRole('checkbox', { name: 'Spotify' })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Apple Music' })).not.toBeChecked()
  await page.getByRole('button', { name: 'Back to cards' }).click()
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, exported)
  await expect(first.getByLabel('Release year')).toHaveValue('1993')
  await expect(first.getByLabel('Artist')).toHaveValue('Björk, MØ')
  await expect(duplicate.getByLabel('Song link')).toHaveValue(secondLink)
  expect(external).toEqual([])
})

test('compare an English Exportify CSV with a saved edition and keep an incomplete row as a draft', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, `${header}\nOriginal card,Artist,1984,${link}`)
  await page.getByLabel('Edition name').fill('Original')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('button', { name: 'Deutsch' }).click()
  await page.getByRole('button', { name: 'CSV importieren' }).click()
  await page.getByLabel('CSV-Datei').setInputFiles({
    name: 'liked-songs.csv', mimeType: 'text/csv', buffer: Buffer.from([
      'Track URI,Track Name,Album Name,Artist Name(s),Album Release Date,Danceability',
      'spotify:track:0123456789abcdefghijAB,"Été, Live",Sample,"MØ, Björk",1997,0.5',
      ',Incomplete,Sample,Artist,unknown,0.5',
      'spotify:track:0123456789abcdefghijCD,Invalid day,Sample,Artist,2021-02-29,0.5',
    ].join('\n')),
  })

  const first = page.getByRole('row', { name: /^2 / })
  const draft = page.getByRole('row', { name: /^3 / })
  const invalidDate = page.getByRole('row', { name: /^4 / })
  await expect(first.getByLabel('Titel')).toHaveValue('Été, Live')
  await expect(first.getByLabel('Interpret')).toHaveValue('MØ, Björk')
  await expect(first.getByLabel('Erscheinungsjahr')).toHaveValue('1997')
  await expect(first.getByText(/Das Albumjahr kann/)).toBeVisible()
  await expect(draft.getByLabel('Songlink')).toHaveValue('')
  await expect(draft.getByLabel('Erscheinungsjahr')).toHaveValue('')
  await expect(draft.getByText('Entwurf', { exact: true })).toBeVisible()
  await expect(draft.getByLabel('Zeile übernehmen 3')).not.toBeChecked()
  await expect(invalidDate.getByLabel('Erscheinungsjahr')).toHaveValue('')
  await expect(invalidDate.getByLabel('Zeile übernehmen 4')).not.toBeChecked()

  await page.getByLabel('Duplikate vergleichen mit').selectOption({ label: 'Original' })
  await expect(first.getByText('Doppelter Songlink')).toBeVisible()
  await page.getByLabel('Name der Edition').fill('Liked Songs')
  const save = page.getByRole('button', { name: 'Geprüfte Karten speichern' })
  await expect(save).toBeDisabled()
  await first.getByLabel('Dieses Duplikat behalten').check()
  await draft.getByLabel('Zeile übernehmen 3').check()
  await save.click()
  await expect(page.getByRole('listitem')).toHaveText([/01.*Été, Live.*MØ, Björk/, /02.*Incomplete.*Entwurf/])
  await expect(page.getByText('Lokal gespeichert')).toBeVisible()
  await page.getByRole('button', { name: 'Alle Editionen' }).click()
  await page.getByRole('button', { name: /Original/ }).click()
  await expect(page.getByRole('listitem')).toHaveText([/01.*Original card/])
  await expect(page.getByLabel('Erscheinungsjahr')).toHaveValue('1984')
})

test('direct saved-album and ZIP uploads to the individual Exportify track CSV', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, 'Album URI,Album Name,Artist Name(s),Album Release Date\nspotify:album:0123456789abcdefghijAB,Collection,Artist,2020')
  await expect(page.getByRole('alert')).toContainText('Choose an individual Exportify track CSV from a playlist or Liked Songs.')

  await page.getByLabel('CSV file').setInputFiles({
    name: 'archive.csv', mimeType: 'text/csv', buffer: Buffer.from('504b0506000000000000000000000000000000000000', 'hex'),
  })
  await expect(page.getByRole('alert')).toContainText('Extract the ZIP and choose an individual track CSV.')
  await expect(page.getByRole('table')).toHaveCount(0)
})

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
  await expect(playlist.getByText('Use a full Spotify track link.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Download reviewed CSV' })).toBeDisabled()
  await playlist.getByLabel('Include row 8').uncheck()
  await page.getByLabel('Include row 4').check()
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download reviewed CSV' }).click()
  const download = await downloading
  const exported = await readFile(await download.path(), 'utf8')
  expect(exported).toContain(`"Été, ""Live""","Art","2020","${link}","1985","track"`)
  expect(exported).toContain(`"'=A1","First\nLast"`)
  expect(exported).not.toContain('Duplicate')
  await upload(page, exported)
  await expect(page.getByRole('row', { name: /^2 / }).getByLabel('Release year')).toHaveValue('1985')
  await expect(page.getByRole('row', { name: /^3 / }).getByLabel('Title')).toHaveValue('=A1')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(page.getByRole('heading', { name: /Create your first edition/ })).toBeVisible()
})

test('save and restore 300 reviewed cards in order without changing the original', async ({ page, browser }) => {
  const external: string[] = []
  await page.route('**/*', route => {
    const url = route.request().url()
    if (new URL(url).hostname === '127.0.0.1') return route.continue()
    external.push(url)
    return route.abort()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const tracks = Array.from({ length: 300 }, (_, index) =>
    `Track ${index + 1},Artist,1984,https://open.spotify.com/track/${String(index).padStart(22, '0')}`,
  )
  await upload(page, [header, 'Track 1,Artist,,', tracks[0], ...tracks.slice(1)].join('\r\n'))
  await expect(page.getByText('Included rows: 300 / 301')).toBeVisible()
  await page.getByLabel('Release year · row 2', { exact: true }).fill('1984')
  await page.getByLabel('Song link · row 2', { exact: true }).fill(tracks[0].split(',')[3])
  await expect(page.getByRole('row', { name: /^2 / }).getByText('Duplicate song link')).toBeVisible()
  await page.getByLabel('Include row 3', { exact: true }).uncheck()
  await page.getByLabel('Include row 2', { exact: true }).check()
  await page.getByLabel('Edition name').fill('Compilation')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByRole('heading', { name: 'Cards · 300' })).toBeVisible()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.reload()
  await page.getByRole('button', { name: /Compilation/ }).click()
  const cards = page.getByRole('listitem')
  await expect(cards).toHaveCount(300)
  const titles = tracks.map((_, index) => new RegExp(`^${String(index + 1).padStart(2, '0')}\\s*Track ${index + 1}\\s*Artist$`))
  await expect(cards.getByRole('button')).toHaveText(titles)
  await page.getByLabel('Card colors').selectOption('dusk')
  await expect(page.getByText('Saved locally')).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download .flipbeat backup' }).click()
  const archive = await readFile(await (await download).path())

  const clean = await browser.newContext({ locale: 'en-US' })
  try {
    const restored = await clean.newPage()
    await restored.goto('/')
    await restored.getByLabel('Restore .flipbeat backup').setInputFiles({
      name: 'compilation.flipbeat', mimeType: 'application/zip', buffer: archive,
    })
    await expect(restored.getByRole('listitem').getByRole('button')).toHaveText(titles)
    await expect(restored.getByLabel('Card colors')).toHaveValue('dusk')
    await restored.getByRole('listitem').last().getByRole('button').click()
    await expect(restored.getByLabel('Song link', { exact: true })).toHaveValue(tracks[299].split(',')[3])
    await restored.getByRole('button', { name: 'Print review' }).click()
    await expect(restored.getByText('Spotify: 300 / 300')).toBeVisible()
    await expect(restored.getByText('Ready for printing')).toBeVisible()
  } finally {
    await clean.close()
  }

  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('article', { name: 'Compilation', exact: true }).getByRole('button', { name: 'Duplicate edition' }).click()
  await page.getByRole('article', { name: 'Compilation (copy)', exact: true }).getByRole('button', { name: /Compilation/ }).click()
  await page.getByLabel('Title').fill('Changed in the copy')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, `${header}\n${tracks[0]}\nIncomplete,Artist,,`)
  await page.getByLabel('Compare duplicates with').selectOption({ label: 'Compilation' })
  await expect(page.getByText('Duplicate song link')).toBeVisible()
  await page.getByRole('row', { name: /^2 / }).getByLabel('Include row 2').uncheck()
  await page.getByLabel('Include row 3').check()
  await page.getByLabel('Edition name').fill('Review')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByRole('heading', { name: 'Cards · 1' })).toBeVisible()
  await expect(cards.last()).toContainText('Draft')
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('article', { name: 'Compilation', exact: true }).getByRole('button', { name: /Compilation/ }).click()
  await expect(page.getByRole('heading', { name: 'Cards · 300' })).toBeVisible()
  await expect(cards.getByRole('button')).toHaveText(titles)
  expect(external).toEqual([])
})

test('preserve a cleared original year and require a new upload for an ambiguous file ending', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const broken = `${header}\nValid,Art,1984,${link}\n"Never closed\nHidden,Art,1984,${link}`
  await upload(page, broken)
  await expect(page.getByRole('alert')).toContainText('cannot tell where the remaining rows begin')
  await expect(page.getByRole('button', { name: 'Download reviewed CSV' })).toBeDisabled()
  await upload(page, `${header}\nValid,Art,1984,${link}\n"Never closed\n"Hidden",Art,1984,${link}\n`)
  await expect(page.getByRole('alert')).toContainText('cannot tell where the remaining rows begin')
  await page.getByLabel('Edition name').fill('Partial import')
  await expect(page.getByRole('button', { name: 'Save reviewed cards' })).toBeDisabled()

  await upload(page, `${header},originalReleaseYear\nRemaster,Artist,2020,${link},1984`)
  const year = page.getByLabel('Release year · row 2', { exact: true })
  await year.fill('')
  const downloading = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download reviewed CSV' }).click()
  const exported = await readFile(await (await downloading).path(), 'utf8')
  expect(exported).toContain(`"Remaster","Artist","2020","${link}",""`)
  await upload(page, exported)
  await expect(year).toHaveValue('')
  await expect(page.getByText('Draft', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Include row 2', { exact: true })).not.toBeChecked()
})

test('explicitly keeping a duplicate saves both reviewed cards in order', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, `${header}\nFirst,Artist,1984,${link}\nSecond,Artist,1984,${link}\n`)
  await page.getByLabel('Edition name').fill('Kept duplicates')
  const save = page.getByRole('button', { name: 'Save reviewed cards' })
  await expect(save).toBeDisabled()
  for (const checkbox of await page.getByRole('checkbox', { name: 'Keep this duplicate' }).all()) await checkbox.check()
  await save.click()
  await expect(page.getByRole('listitem')).toHaveText([/01.*First/, /02.*Second/])
})

test('download a large reviewed CSV as numbered reimportable parts', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const rows = Array.from({ length: 10_000 }, (_, index) =>
    `${index + 1} ${'x'.repeat(127)},Artist,1984,https://open.spotify.com/track/${String(index).padStart(22, '0')}`)
  const input = [header, ...rows].join('\n')
  expect(Buffer.byteLength(input)).toBeLessThan(2 * 1024 * 1024)
  await upload(page, input)
  await expect(page.getByText('Included rows: 10000 / 10000')).toBeVisible()
  const pending = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download reviewed CSV' }).click()
  const download = await pending
  expect(download.suggestedFilename()).toBe('flipbeat-reviewed.zip')
  const zip = new ZipReader(new Uint8ArrayReader(new Uint8Array(await readFile(await download.path()))))
  try {
    const parts = await zip.getEntries()
    expect(parts.map(part => part.filename)).toEqual(['flipbeat-reviewed-01.csv', 'flipbeat-reviewed-02.csv'])
    let start = 1
    for (const part of parts) {
      if (part.directory) throw new Error('Expected a CSV file')
      const text = await part.getData(new TextWriter())
      expect(Buffer.byteLength(text)).toBeLessThanOrEqual(2 * 1024 * 1024)
      const count = text.trimEnd().split('\n').length - 1
      await upload(page, text)
      await expect(page.getByText(`Included rows: ${count} / ${count}`)).toBeVisible()
      await expect(page.getByLabel('Title · row 2', { exact: true })).toHaveValue(new RegExp(`^${start} `))
      start += count
    }
    expect(start).toBe(10_001)
  } finally { await zip.close() }
})

test('review Spotify links locally, then restore the saved edition independently', async ({ page, browser }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Import CSV' }).click()
  const example = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download example CSV' }).click()
  const template = await readFile(await (await example).path(), 'utf8')
  expect(template).toContain('https://open.spotify.com/track/')
  await upload(page, template)
  await expect(page.getByText('Included rows: 1 / 1')).toBeVisible()

  const sharedLink = link.replace('/track/', '/intl-de/track/') + '?si=shared'
  await upload(page, `title;artist;releaseYear;songLink;originalReleaseYear;kind\n"Été; Live";Art;2020;${sharedLink};1984;song\nMissing;Art;2000;;;track\nWrong;Art;2000;https://music.apple.com/at/song/example/456;;track\n;;;;;\nDuplicate;Art;1984;${link};;track\nUndated;Art;;https://open.spotify.com/track/0123456789abcdefghijCD;;track`)
  const row = (number: number) => page.getByRole('row', { name: new RegExp(`^${number} `) })
  await expect(row(2).getByLabel('Song link')).toHaveValue(link)
  await expect(row(3).getByText('Draft', { exact: true })).toBeVisible()
  await expect(row(3).getByLabel('Include row 3')).not.toBeChecked()
  await expect(row(4).getByText('Use a full Spotify track link.')).toBeVisible()
  await expect(row(5).getByText('Draft', { exact: true })).toBeVisible()
  await expect(row(6).getByText('Duplicate song link')).toBeVisible()
  await expect(row(7).getByText('Draft', { exact: true })).toBeVisible()
  await expect(row(7).getByLabel('Include row 7')).not.toBeChecked()
  await row(3).getByLabel('Include row 3').check()
  await row(4).getByLabel('Include row 4').uncheck()
  await expect(page.getByRole('button', { name: 'Download reviewed CSV' })).toBeDisabled()
  await row(6).getByLabel('Include row 6').uncheck()

  const reviewed = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download reviewed CSV' }).click()
  const csv = await readFile(await (await reviewed).path(), 'utf8')
  expect(csv).toContain('originalReleaseYear,kind')
  expect(csv).toContain(`"Été; Live","Art","2020","${link}","1984","song"`)
  await page.getByLabel('Edition name').fill('Spotify CSV')
  await page.getByRole('button', { name: 'Save reviewed cards' }).click()
  await expect(page.getByText('Saved locally')).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveCount(2)
  await expect(page.getByLabel('Release year')).toHaveValue('1984')

  const backup = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download .flipbeat backup' }).click()
  const buffer = await readFile(await (await backup).path())
  const clean = await browser.newContext({ locale: 'en-US' })
  try {
    const restored = await clean.newPage()
    await restored.goto('/')
    await restored.getByLabel('Restore .flipbeat backup').setInputFiles({
      name: 'spotify.flipbeat', mimeType: 'application/zip', buffer,
    })
    await expect(restored.getByRole('listitem')).toHaveCount(2)
    await expect(restored.getByRole('listitem').last()).toContainText('Draft')
    await expect(restored.getByLabel('Song link', { exact: true })).toHaveValue(link)
    await restored.getByRole('button', { name: 'Print review' }).click()
    await expect(restored.getByRole('checkbox', { name: 'Spotify' })).toBeChecked()
    await expect(restored.getByRole('checkbox', { name: 'Apple Music' })).not.toBeChecked()
    await expect(restored.getByText('Printing blocked')).toBeVisible()
  } finally {
    await clean.close()
  }
})

test('validate the CSV size, record count and encoding without changing the library', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Edition name').fill('Existing edition')
  await page.getByRole('button', { name: 'Create edition' }).click()
  await page.getByRole('button', { name: 'Add card' }).click()
  await page.getByLabel('Title').fill('Existing draft')
  await expect(page.getByText('Saved locally')).toBeVisible()
  await page.getByRole('button', { name: 'All editions' }).click()
  await page.getByRole('button', { name: 'Import CSV' }).click()
  await upload(page, `${header}\n${'Example,Artist,1984,\n'.repeat(10_000)}`)
  await expect(page.getByText('Included rows: 0 / 10000')).toBeVisible()
  await upload(page, `${header}\n${'Example,Artist,1984,\n'.repeat(10_001)}`)
  await expect(page.getByRole('alert')).toContainText('10,000 rows')
  await upload(page, `${header}\n${'x'.repeat(2 * 1024 * 1024)}`)
  await expect(page.getByRole('alert')).toContainText('2 MB')
  await page.getByLabel('CSV file').setInputFiles({
    name: 'invalid.csv', mimeType: 'text/csv', buffer: Buffer.from([255, 254, 0]),
  })
  await expect(page.getByRole('alert')).toContainText('UTF-8')
  await page.getByRole('button', { name: 'Cancel' }).click()
  await page.reload()
  const existing = page.getByRole('article', { name: 'Existing edition' })
  await expect(page.getByRole('article')).toHaveCount(1)
  await existing.getByRole('button', { name: /Existing edition/ }).click()
  await expect(page.getByLabel('Title')).toHaveValue('Existing draft')
})
