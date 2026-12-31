import type { FileEntry } from '@zip.js/zip.js'
import { defaultDesign, defaultPrintSettings, reviewCard, reviewPrint, type Card, type CardDesign, type Edition, type PrintSettings } from './model'
import { readSongLink, services, type MusicService } from './songLinks'
import { readEditionLogo } from './editionLogo'
import { validPrintDimension } from './printDimensions'

const manifestPath = 'manifest.json'
const tracksPath = 'tracks.json'
const layoutPath = 'templates/layout.json'
const printPath = 'print/settings.json'
const logoPath = 'assets/logo.png'
const paths = new Set([manifestPath, tracksPath, layoutPath, printPath, logoPath])
const maxBytes = 4 * 1024 * 1024
const maxCards = 10_000
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const decoder = new TextDecoder('utf-8', { fatal: true })
const options = { strictness: 'strict', checkOverlappingEntry: true, checkCrc32: true, useWebWorkers: false } as const

export class BackupError extends Error {
  constructor(readonly reason: 'backupSize' | 'backupVersion' | 'backupInvalid') {
    super(reason)
  }
}

function assert(condition: unknown): asserts condition {
  if (!condition) throw new BackupError('backupInvalid')
}

function strings<T extends string>(value: unknown, allowed?: readonly T[]): value is T[] {
  return Array.isArray(value) && value.every(item =>
    typeof item === 'string' && (!allowed || allowed.some(candidate => candidate === item)))
}

function object(value: unknown): Record<string, unknown> {
  assert(value && typeof value === 'object' && !Array.isArray(value))
  return value as Record<string, unknown>
}

function versionedCard(card: Card) {
  const songLink = readSongLink(card.songLink)?.url ?? ''
  const additionalLink = readSongLink(card.additionalLink ?? '')?.url ?? ''
  const needsLinkReview = Boolean(card.needsLinkReview
    || (card.songLink.trim() && !songLink) || (card.additionalLink?.trim() && !additionalLink))
  const safeCard = {
    id: card.id, title: card.title, artist: card.artist, releaseYear: card.releaseYear,
    songLink, additionalLink, needsLinkReview,
    sameRecording: Boolean(card.sameRecording && songLink && additionalLink && !needsLinkReview),
  }
  return { ...safeCard, draft: reviewCard(safeCard).draft }
}

export async function makeBackup(edition: Edition) {
  const { targets } = reviewPrint(edition)
  if (edition.cards.length > maxCards) throw new BackupError('backupSize')
  const design = edition.design ?? defaultDesign
  const { mode, ...settings } = edition.printSettings ?? defaultPrintSettings
  const schemaVersion = design.colors === 'monochrome' || mode === 'manualDuplex' || mode === 'separateSheets' ? 2 : 1
  const entries = [
    [manifestPath, { schemaVersion, editionId: edition.id, name: edition.name }],
    [tracksPath, edition.cards.map(versionedCard)],
    [layoutPath, { ...design, logo: edition.logo ? logoPath : undefined }],
    [printPath, { targets, excludedCards: edition.excludedCards ?? [], ...settings, mode: schemaVersion === 2 ? mode : undefined }],
  ] as const
  const data = entries.map(([path, value]) => [path, JSON.stringify(value)] as const)
  const payload = new Blob(data.map(([, text]) => text))
  if (payload.size + (edition.logo?.size ?? 0) > maxBytes) throw new BackupError('backupSize')
  const { BlobWriter, BlobReader, TextReader, ZipWriter } = await import('@zip.js/zip.js')
  // Both backup versions use these uncompressed entries and an optional PNG.
  const writer = new ZipWriter(new BlobWriter('application/zip'), { level: 0, useWebWorkers: false })
  for (const [path, text] of data) await writer.add(path, new TextReader(text))
  if (edition.logo) await writer.add(logoPath, new BlobReader(edition.logo))
  const archive = await writer.close()
  if (archive.size > maxBytes) throw new BackupError('backupSize')
  return archive
}

function validateCard(value: unknown): Card {
  const { id, title, artist, releaseYear, songLink, additionalLink, sameRecording, needsLinkReview, draft } = object(value)
  assert(typeof id === 'string' && uuid.test(id))
  assert(typeof title === 'string' && typeof artist === 'string' && typeof releaseYear === 'string')
  assert(typeof songLink === 'string' && typeof additionalLink === 'string')
  assert(typeof sameRecording === 'boolean' && typeof needsLinkReview === 'boolean')
  assert(!songLink || readSongLink(songLink)?.url === songLink)
  assert(!additionalLink || readSongLink(additionalLink)?.url === additionalLink)
  const card = { id, title, artist, releaseYear, songLink, additionalLink, sameRecording, needsLinkReview }
  assert(typeof draft === 'boolean')
  if (sameRecording) {
    const first = readSongLink(songLink)
    const second = readSongLink(additionalLink)
    assert(first && second && first.service !== second.service)
  }
  return card
}

function validateDesign(value: unknown): CardDesign {
  const { layout, colors, font } = object(value)
  assert(layout === 'record' || layout === 'stack')
  assert(colors === 'electric' || colors === 'dusk' || colors === 'paper' || colors === 'monochrome')
  assert(font === 'display' || font === 'sans')
  return { layout, colors, font }
}

function validatePrint(options: Record<string, unknown>): PrintSettings {
  const { mode, paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm, marginMm, gapMm, bleedMm, cropMarks, binding, output } = options
  assert(mode === undefined || mode === 'automaticDuplex' || mode === 'manualDuplex' || mode === 'separateSheets')
  assert(validPrintDimension('paperWidthMm', paperWidthMm) && validPrintDimension('paperHeightMm', paperHeightMm)
    && validPrintDimension('cardWidthMm', cardWidthMm) && validPrintDimension('cardHeightMm', cardHeightMm)
    && validPrintDimension('marginMm', marginMm) && validPrintDimension('gapMm', gapMm)
    && validPrintDimension('bleedMm', bleedMm))
  assert(typeof cropMarks === 'boolean' && (binding === 'longEdge' || binding === 'shortEdge'))
  assert(output === 'combined' || output === 'individual')
  return { mode, paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm, marginMm, gapMm, bleedMm, cropMarks, binding, output }
}

export async function restoreBackup(file: Blob): Promise<Edition> {
  if (file.size > maxBytes) throw new BackupError('backupSize')
  const { BlobReader, BlobWriter, Uint8ArrayWriter, ZipReader } = await import('@zip.js/zip.js')
  const reader = new ZipReader(new BlobReader(file), options)
  try {
    const files = new Map<string, FileEntry>()
    for await (const entry of reader.getEntriesGenerator()) {
      assert(!entry.directory && paths.has(entry.filename) && !files.has(entry.filename))
      assert(!entry.encrypted && entry.compressionMethod === 0)
      assert(entry.uncompressedSize > 0 && entry.uncompressedSize === entry.compressedSize && entry.uncompressedSize <= file.size)
      files.set(entry.filename, entry)
    }

    async function read(path: string): Promise<unknown> {
      const entry = files.get(path)
      assert(entry)
      const bytes = await entry.getData(new Uint8ArrayWriter(), options) as Uint8Array
      return JSON.parse(decoder.decode(bytes)) as unknown
    }

    const { schemaVersion, editionId, name } = object(await read(manifestPath))
    if (schemaVersion !== 1 && schemaVersion !== 2) throw new BackupError('backupVersion')
    assert(typeof editionId === 'string' && uuid.test(editionId) && typeof name === 'string' && name.trim())
    const values = await read(tracksPath)
    assert(Array.isArray(values) && values.length <= maxCards)
    const cards = values.map(validateCard)
    const identities = new Set(cards.map(card => card.id))
    assert(identities.size === cards.length)
    const layout = object(await read(layoutPath))
    const design = validateDesign(layout)
    let logo: Blob | undefined
    const asset = files.get(logoPath)
    if (asset) {
      assert(layout.logo === logoPath && asset.uncompressedSize <= 256 * 1024)
      const png = await asset.getData(new BlobWriter('image/png'), options)
      logo = await readEditionLogo(png)
      assert(logo)
    } else assert(layout.logo === undefined)
    const print = object(await read(printPath))
    const { targets, excludedCards } = print
    const printSettings = validatePrint(print.paperWidthMm === undefined ? { ...defaultPrintSettings, mode: print.mode } : print)
    assert(strings<MusicService>(targets, services) && targets.length > 0 && new Set(targets).size === targets.length)
    assert(strings(excludedCards) && new Set(excludedCards).size === excludedCards.length)
    assert(excludedCards.every(id => identities.has(id)))
    return { id: editionId, name, cards, design, targets, excludedCards, logo, printSettings, updatedAt: Date.now() }
  } catch (error) {
    if (error instanceof BackupError) throw error
    throw new BackupError('backupInvalid')
  } finally {
    await reader.close()
  }
}
