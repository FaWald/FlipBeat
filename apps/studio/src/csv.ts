import { newCard, type Card } from './model'

export const csvFields = ['title', 'artist', 'releaseYear', 'songLink'] as const
export const maxCsvBytes = 2 * 1024 * 1024
export type CsvProblem = 'csvColumns' | 'csvKind' | 'csvMalformed'
export type CsvRow = { record: number; card: Card; include: boolean; checkYear: boolean; problem?: CsvProblem }
const ownFormat = 'flipbeatCsvVersion'
const formula = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/

function readRecords(text: string, separator: string) {
  const rows: { fields: string[]; record: number; malformed: boolean }[] = []
  let record = 1
  let fields: string[] = []
  let cell = ''
  let state: 'plain' | 'quoted' | 'closed' | 'broken' = 'plain'

  function finishCell() {
    fields.push(cell)
    cell = ''
    state = 'plain'
  }

  function finishRecord(malformed: boolean) {
    finishCell()
    if (malformed || fields.some(field => field.trim())) rows.push({ fields, record, malformed })
    if (rows.length > 10_001) throw new Error('records')
    record += 1
    fields = []
  }

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (state === 'quoted') {
      if (character !== '"') cell += character
      else if (text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else state = 'closed'
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      finishRecord(state === 'broken')
    } else if (state === 'broken') {
      cell += character
    } else if (character === separator) {
      finishCell()
    } else if (character === '"' && state === 'plain' && !cell) {
      state = 'quoted'
    } else {
      if (character === '"' || state === 'closed') state = 'broken'
      cell += character
    }
  }

  if (cell || fields.length || state !== 'plain') finishRecord(state === 'quoted' || state === 'broken')
  return rows
}

export function readCsv(input: string): CsvRow[] {
  const text = input.replace(/^\uFEFF/, '')
  const firstLine = text.trimStart().split(/\r\n|\r|\n/, 1)[0]
  const [header, ...records] = readRecords(text, firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',')
  const columns = header?.fields.map(field => field.trim()) ?? []
  if (header?.malformed || new Set(columns).size !== columns.length || !csvFields.every(field => columns.includes(field))) {
    throw new Error('header')
  }

  return records.map(({ fields, record, malformed }) => {
    const ownRow = fields[columns.indexOf(ownFormat)] === '1'
    function get(key: string) {
      const value = fields[columns.indexOf(key)] ?? ''
      return ownRow && value.startsWith("'") && (formula.test(value.slice(1)) || value.startsWith("''"))
        ? value.slice(1) : value
    }

    const kind = get('kind').trim().toLowerCase()
    const originalYear = get('originalReleaseYear').trim()
    let problem: CsvProblem | undefined
    if (malformed) problem = 'csvMalformed'
    else if (fields.length > columns.length) problem = 'csvColumns'
    else if (kind && kind !== 'track' && kind !== 'song') problem = 'csvKind'
    return {
      record,
      include: !problem,
      checkYear: !ownRow && !originalYear && Boolean(get('releaseYear').trim()),
      problem,
      card: {
        ...newCard(),
        title: get('title'),
        artist: get('artist'),
        releaseYear: originalYear || get('releaseYear'),
        songLink: get('songLink'),
      },
    }
  })
}

export function writeCsv(cards: Card[]): string {
  const lines = cards.map(card => [
    ...csvFields.map(field => {
      const value = card[field]
      const escaped = formula.test(value) || value.startsWith("'") ? `'${value}` : value
      return `"${escaped.replaceAll('"', '""')}"`
    }),
    '1',
  ].join(','))
  return `${[...csvFields, ownFormat].join(',')}\r\n${lines.join('\r\n')}\r\n`
}

export function songLinkKey(link: string): string {
  const value = link.trim()
  if (!/^https:\/\/\S+$/i.test(value) || !URL.canParse(value)) return ''
  const url = new URL(value)
  if (url.username || url.password || url.port || url.hash) return ''
  if (url.hostname === 'open.spotify.com') {
    const track = /^\/(?:intl-[a-z]{2}\/)?track\/([a-z\d]{22})\/?$/i.exec(url.pathname)?.[1]
    return track ? `spotify:${track}` : ''
  }
  if (url.hostname === 'music.apple.com') {
    const albumSong = /^\/[a-z]{2}\/album\/[^/]+\/\d+\/?$/i.test(url.pathname)
      && url.searchParams.getAll('i').length === 1 ? url.searchParams.get('i') : null
    const song = /^\/[a-z]{2}\/song\/[^/]+\/(\d+)\/?$/i.exec(url.pathname)?.[1] ?? albumSong
    if (song && /^\d+$/.test(song)) return `apple:${song}`
  }
  return ''
}
