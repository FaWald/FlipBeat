import { newCard, reviewCard, type Card } from './model'
import { readSongLink } from './songLinks'

export const csvFields = ['title', 'artist', 'releaseYear', 'songLink'] as const
export const maxCsvBytes = 2 * 1024 * 1024
export type CsvProblem = 'csvColumns' | 'csvKind' | 'csvMalformed' | 'csvUnclosedQuote'
export type CsvRow = {
  record: number
  card: Card
  include: boolean
  checkYear: boolean
  problem?: CsvProblem
  sourceYear: string
  originalReleaseYear: string
  kind: string
  keepDuplicate?: boolean
}
const ownFormat = 'flipbeatCsvVersion'
const formula = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/

function readRecords(text: string, separator: string) {
  const rows: { fields: string[]; record: number; quotingProblem?: CsvProblem }[] = []
  let record = 1
  let fields: string[] = []
  let cell = ''
  let state: 'plain' | 'quoted' | 'closed' | 'broken' = 'plain'

  function finishCell() {
    fields.push(cell)
    cell = ''
    state = 'plain'
  }

  function finishRecord(quotingProblem?: CsvProblem) {
    const hasFields = fields.length > 0 || state !== 'plain' || Boolean(cell.trim())
    finishCell()
    if (hasFields) rows.push({ fields, record, quotingProblem })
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
      finishRecord(state === 'broken' ? 'csvMalformed' : undefined)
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

  if (cell || fields.length || state !== 'plain') {
    finishRecord(state === 'quoted' ? 'csvUnclosedQuote' : state === 'broken' ? 'csvMalformed' : undefined)
  }
  return rows
}

export function readCsv(input: string): CsvRow[] {
  const text = input.replace(/^\uFEFF/, '')
  const firstLine = text.trimStart().split(/\r\n|\r|\n/, 1)[0].replace(/"(?:""|[^"])*"/g, '')
  const [header, ...records] = readRecords(text, firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',')
  const columns = header?.fields.map(field => field.trim()) ?? []
  if (header?.quotingProblem || new Set(columns).size !== columns.length || !csvFields.every(field => columns.includes(field))) {
    throw new Error('header')
  }

  return records.map(({ fields, record, quotingProblem }) => {
    const ownRow = fields[columns.indexOf(ownFormat)] === '1'
    function get(key: string) {
      const value = fields[columns.indexOf(key)] ?? ''
      return ownRow && value.startsWith("'") && (formula.test(value.slice(1)) || value.startsWith("''"))
        ? value.slice(1) : value
    }

    const kind = get('kind').trim()
    const isMusic = !kind || /^(track|song)$/i.test(kind)
    const sourceYear = get('releaseYear')
    const originalYear = get('originalReleaseYear').trim()
    const songLink = get('songLink')
    const card = {
      ...newCard(),
      title: get('title'),
      artist: get('artist'),
      releaseYear: originalYear || sourceYear,
      songLink: spotifyCsvLink(songLink)?.url ?? songLink,
    }
    const review = reviewCard(card)
    let problem: CsvProblem | undefined
    if (quotingProblem) problem = quotingProblem
    else if (fields.length > columns.length) problem = 'csvColumns'
    else if (!isMusic) problem = 'csvKind'
    return {
      record,
      include: !problem && !review.missing.length && !review.invalidYear,
      checkYear: !ownRow && !originalYear && Boolean(sourceYear.trim()),
      problem,
      sourceYear,
      originalReleaseYear: originalYear,
      kind,
      card,
    }
  })
}

export function writeCsv(rows: CsvRow[]): string {
  const lines = rows.map(({ card, sourceYear, originalReleaseYear, kind }) => [
    ...[card.title, card.artist, originalReleaseYear && card.releaseYear.trim() ? sourceYear : card.releaseYear,
      spotifyCsvLink(card.songLink)?.url ?? '', originalReleaseYear ? card.releaseYear : '', kind].map(value => {
      const escaped = formula.test(value) || value.startsWith("'") ? `'${value}` : value
      return `"${escaped.replaceAll('"', '""')}"`
    }),
    '1',
  ].join(','))
  return `${[...csvFields, 'originalReleaseYear', 'kind', ownFormat].join(',')}\r\n${lines.join('\r\n')}\r\n`
}

export function spotifyCsvLink(link: string) {
  const source = readSongLink(link)
  return source?.service === 'spotify' ? source : undefined
}
