import { newCard, reviewCard, type Card } from './model'
import { readSongLink } from './songLinks'

export const csvFields = ['title', 'artist', 'releaseYear', 'songLink'] as const
type CsvField = typeof csvFields[number]
export const maxCsvBytes = 2 * 1024 * 1024
export type CsvProblem = 'csvColumns' | 'csvKind' | 'csvMalformed' | 'csvUnclosedQuote'
export type CsvRow = {
  record: number
  card: Card
  include: boolean
  checkYear?: 'original' | 'album'
  problem?: CsvProblem
  sourceYear: string
  originalReleaseYear: string
  originalYearCleared: boolean
  kind: string
  keepDuplicate?: boolean
}
const ownFormat = 'flipbeatCsvVersion'
const originalClearedField = 'flipbeatOriginalYearCleared'
const formula = /^(?:[\t\r\n]|\s*[=+\-@＝＋－＠])/
const exportifyFields = [
  { title: 'Track Name', artist: 'Artist Name(s)', releaseYear: 'Album Release Date', songLink: 'Track URI' },
  { title: 'Track-Name', artist: 'Künstlername(n)', releaseYear: 'Veröffentlichungsdatum des Albums', songLink: 'Track-URI' },
]

function requiredColumns(find: (field: CsvField) => number) {
  const indices = { title: find('title'), artist: find('artist'), releaseYear: find('releaseYear'), songLink: find('songLink') }
  if (Object.values(indices).every(index => index !== -1)) return indices
}

function exportifyColumns(columns: string[]) {
  const normalized = columns.map(field => field.normalize('NFC').toLowerCase())
  for (const fields of exportifyFields) {
    const indices = requiredColumns(field => {
      const key = fields[field].toLowerCase()
      const index = normalized.indexOf(key)
      return index === normalized.lastIndexOf(key) ? index : -1
    })
    if (indices) return indices
  }
}

function albumReleaseYear(value: string) {
  const date = value.trim()
  if (/^[1-9]\d{3}$/.test(date)) return date
  if (/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) && new Date(date).toJSON()?.slice(0, 10) === date) {
    return date.slice(0, 4)
  }
  return ''
}

function readRecords(text: string, separator: string) {
  const rows: { fields: string[]; record: number; quotingProblem?: CsvProblem }[] = []
  let record = 1
  let fields: string[] = []
  let cell = ''
  let state: 'plain' | 'quoted' | 'closed' | 'broken' = 'plain'
  let multiline = false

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
    multiline = false
  }

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (state === 'quoted') {
      if (character === '\n' || character === '\r') multiline = true
      if (character !== '"') cell += character
      else if (text[index + 1] === '"') {
        cell += '"'
        index += 1
      } else state = 'closed'
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      finishRecord(state === 'broken' ? multiline ? 'csvUnclosedQuote' : 'csvMalformed' : undefined)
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
    finishRecord(state === 'quoted' || (state === 'broken' && multiline) ? 'csvUnclosedQuote'
      : state === 'broken' ? 'csvMalformed' : undefined)
  }
  return rows
}

export function readCsv(input: string): CsvRow[] {
  const text = input.replace(/^\uFEFF/, '')
  const firstLine = text.trimStart().split(/\r\n|\r|\n/, 1)[0].replace(/"(?:""|[^"])*"/g, '')
  const [header, ...records] = readRecords(text, firstLine.includes(';') && !firstLine.includes(',') ? ';' : ',')
  const columns = header?.fields.map(field => field.trim()) ?? []
  if (header?.quotingProblem || new Set(columns).size !== columns.length) throw new Error('header')
  const flipbeat = requiredColumns(field => columns.indexOf(field))
  const exportify = !flipbeat
  const indices = flipbeat ?? exportifyColumns(columns)
  if (!indices) throw new Error('header')
  const yearHint = exportify ? 'album' : 'original'

  return records.map(({ fields, record, quotingProblem }) => {
    const ownRow = !exportify && fields[columns.indexOf(ownFormat)] === '1'
    function get(index: number) {
      const value = fields[index] ?? ''
      return ownRow && value.startsWith("'") && (formula.test(value.slice(1)) || value.startsWith("''"))
        ? value.slice(1) : value
    }

    const kind = exportify ? 'track' : get(columns.indexOf('kind')).trim()
    const isMusic = !kind || /^(track|song)$/i.test(kind)
    const year = get(indices.releaseYear)
    const sourceYear = exportify ? albumReleaseYear(year) : year
    const originalYear = exportify ? '' : get(columns.indexOf('originalReleaseYear')).trim()
    const originalCleared = ownRow && get(columns.indexOf(originalClearedField)) === '1'
    const reference = get(indices.songLink)
    const trackId = exportify ? /^spotify:track:([a-zA-Z0-9]{22})$/.exec(reference.trim())?.[1] : undefined
    const songLink = trackId ? `https://open.spotify.com/track/${trackId}` : reference
    const card = {
      ...newCard(),
      title: get(indices.title),
      artist: get(indices.artist),
      releaseYear: originalCleared ? '' : originalYear || sourceYear,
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
      checkYear: !ownRow && !originalYear && sourceYear.trim() ? yearHint : undefined,
      problem,
      sourceYear,
      originalReleaseYear: originalYear,
      originalYearCleared: originalCleared,
      kind,
      card,
    }
  })
}

export function writeCsv(rows: CsvRow[]): string[] {
  const cleared = (row: CsvRow) => (row.originalYearCleared || Boolean(row.originalReleaseYear)) && !row.card.releaseYear.trim()
  const hasClearedYear = rows.some(cleared)
  const header = [...csvFields, 'originalReleaseYear', 'kind', ownFormat, ...(hasClearedYear ? [originalClearedField] : [])].join(',') + '\r\n'
  const lines = rows.map(row => {
    const { card, sourceYear, originalReleaseYear, originalYearCleared, kind } = row
    const hasOriginal = Boolean(originalReleaseYear) || originalYearCleared
    const values = { title: card.title, artist: card.artist, releaseYear: hasOriginal ? sourceYear : card.releaseYear,
      songLink: spotifyCsvLink(card.songLink)?.url ?? '' }
    const fields = [...csvFields.map(field => values[field]), hasOriginal ? card.releaseYear : '', kind]
    const escapedFields = fields.map(value => {
      const escaped = formula.test(value) || value.startsWith("'") ? `'${value}` : value
      return `"${escaped.replaceAll('"', '""')}"`
    })
    return [...escapedFields, '1', ...(hasClearedYear ? [cleared(row) ? '1' : ''] : [])].join(',') + '\r\n'
  })
  const encoder = new TextEncoder()
  const overhead = encoder.encode(header).length + 3 // UTF-8 BOM
  const parts: string[] = []
  let chunk = [header]
  let bytes = overhead
  for (const line of lines) {
    const size = encoder.encode(line).length
    if (size + overhead > maxCsvBytes) throw new Error('CSV row exceeds the export limit')
    if (bytes + size > maxCsvBytes) {
      parts.push(chunk.join(''))
      chunk = [header]
      bytes = overhead
    }
    chunk.push(line)
    bytes += size
  }
  return [...parts, chunk.join('')]
}

export function spotifyCsvLink(link: string) {
  const source = readSongLink(link)
  return source?.service === 'spotify' ? source : undefined
}
