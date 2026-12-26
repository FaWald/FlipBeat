import { newCard, type Card } from './model'

export const csvFields = ['title', 'artist', 'releaseYear', 'songLink'] as const
export type CsvProblem = 'csvColumns' | 'csvKind'
export type CsvRow = { record: number; card: Card; include: boolean; checkYear: boolean; problem?: CsvProblem }
const ownFormat = 'flipbeatCsvVersion'
const formula = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/

function readRecords(text: string, separator: string) {
  const rows: string[][] = []
  let fields: string[] = []
  let cell = ''
  let state: 'plain' | 'quoted' | 'closed' = 'plain'

  function finishCell() {
    fields.push(cell)
    cell = ''
    state = 'plain'
  }

  function finishRecord() {
    finishCell()
    rows.push(fields)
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
    } else if (character === separator) {
      finishCell()
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      finishRecord()
    } else if (character === '"' && state === 'plain' && !cell) {
      state = 'quoted'
    } else {
      if (character === '"' || state === 'closed') throw new Error(String(rows.length + 1))
      cell += character
    }
  }

  if (state === 'quoted') throw new Error(String(rows.length + 1))
  if (cell || fields.length || state === 'closed') finishRecord()
  return rows
}

export function readCsv(input: string): CsvRow[] {
  const text = input.replace(/^\uFEFF/, '')
  const firstLine = text.split(/\r\n|\r|\n/, 1)[0]
  const [header, ...records] = readRecords(text, firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',')
  const columns = header?.map(field => field.trim()) ?? []
  if (new Set(columns).size !== columns.length || !csvFields.every(field => columns.includes(field))) {
    throw new Error('header')
  }

  return records.map((fields, index) => {
    const ownRow = fields[columns.indexOf(ownFormat)] === '1'
    function get(key: string) {
      const value = fields[columns.indexOf(key)] ?? ''
      return ownRow && value.startsWith("'") && (formula.test(value.slice(1)) || value.startsWith("''"))
        ? value.slice(1) : value
    }

    const kind = get('kind').trim().toLowerCase()
    const originalYear = get('originalReleaseYear').trim()
    const problem = fields.length > columns.length ? 'csvColumns'
      : kind && kind !== 'track' && kind !== 'song' ? 'csvKind' : undefined
    return {
      record: index + 2,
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
  if (!URL.canParse(value)) return value
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return value
  if (url.hostname === 'open.spotify.com' && /^\/track\/[a-z\d]{22}\/?$/i.test(url.pathname)) {
    return `spotify:${url.pathname.split('/')[2]}`
  }
  if (url.hostname === 'music.apple.com') {
    const albumSong = /^\/[a-z]{2}\/album\/[^/]+\/\d+\/?$/i.test(url.pathname)
      && url.searchParams.getAll('i').length === 1 ? url.searchParams.get('i') : null
    const song = /^\/[a-z]{2}\/song\/[^/]+\/(\d+)\/?$/i.exec(url.pathname)?.[1] ?? albumSong
    if (song && /^\d+$/.test(song)) return `apple:${song}`
  }
  return value
}
