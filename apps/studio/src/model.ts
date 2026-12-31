import { readSongLink, type MusicService } from './songLinks'

export interface Card {
  id: string
  title: string
  artist: string
  releaseYear: string
  songLink: string
  additionalLink?: string
  sameRecording?: boolean
  needsLinkReview?: boolean
}

export interface Edition {
  id: string
  name: string
  cards: Card[]
  updatedAt: number
  design?: CardDesign
  targets?: MusicService[]
  excludedCards?: string[]
  logo?: Blob
  printSettings?: PrintSettings
}

export interface CardDesign {
  layout: 'record' | 'stack'
  colors: 'electric' | 'dusk' | 'paper' | 'monochrome'
  font: 'display' | 'sans'
}

export const defaultDesign: CardDesign = { layout: 'record', colors: 'electric', font: 'display' }

export interface PrintSettings {
  mode?: 'automaticDuplex' | 'manualDuplex' | 'separateSheets'
  paperWidthMm: number
  paperHeightMm: number
  cardWidthMm: number
  cardHeightMm: number
  marginMm: number
  gapMm: number
  bleedMm: number
  cropMarks: boolean
  binding: 'longEdge' | 'shortEdge'
  output: 'combined' | 'individual'
}

export const defaultPrintSettings: PrintSettings = {
  paperWidthMm: 210, paperHeightMm: 297, cardWidthMm: 65, cardHeightMm: 65,
  marginMm: 10, gapMm: 2, bleedMm: 0, cropMarks: false, binding: 'longEdge', output: 'combined',
}

export function newEdition(name: string, cards: Card[] = []): Edition {
  return { id: crypto.randomUUID(), name, cards, updatedAt: Date.now() }
}

export function newCard(): Card {
  return { id: crypto.randomUUID(), title: '', artist: '', releaseYear: '', songLink: '' }
}

export function copyCard(card: Card): Card {
  return { ...card, id: crypto.randomUUID() }
}

export function copyEdition(edition: Edition, suffix: string): Edition {
  const cards = edition.cards.map(copyCard)
  const excluded = new Set(edition.excludedCards)
  return {
    ...edition,
    id: crypto.randomUUID(),
    name: `${edition.name} (${suffix})`,
    cards,
    excludedCards: cards.filter((_, index) => excluded.has(edition.cards[index].id)).map(card => card.id),
  }
}

export function reviewCard(card: Card) {
  const fields = ['title', 'artist', 'releaseYear', 'songLink'] as const
  const missing = fields.filter(field => field === 'songLink'
    ? !card.songLink.trim() && !card.additionalLink?.trim() : !card[field].trim())
  const year = card.releaseYear.trim()
  const invalidYear = Boolean(year) && !/^[1-9]\d{3}$/.test(year)
  const links = [card.songLink, card.additionalLink ?? ''].filter(link => link.trim())
  const [first, second] = links.map(readSongLink)
  const conflict = Boolean(first && second && first.service === second.service && first.id !== second.id)
  const invalidLink = Boolean(card.needsLinkReview || (links.length > 0 && !first) || (links.length > 1 && !second))
  const sources = new Set([first?.service, second?.service].filter(service => service !== undefined))
  const draft = missing.length > 0 || invalidYear || invalidLink || conflict
  return { missing, invalidYear, invalidLink, conflict, sources, draft }
}

export function reviewPrint(edition: Edition) {
  const targets: MusicService[] = edition.targets?.length ? edition.targets : ['spotify']
  const excluded = new Set(edition.excludedCards)
  const cards = edition.cards.map(card => {
    const review = reviewCard(card)
    const missingTargets = targets.filter(service => !review.sources.has(service))
    const needsConfirmation = targets.length > 1 && missingTargets.length === 0 && !card.sameRecording
    return { card, review, included: !excluded.has(card.id), missingTargets, needsConfirmation }
  })
  const selected = cards.filter(entry => entry.included)
  const ready = selected.length > 0 && selected.every(entry =>
    !entry.review.draft && !entry.missingTargets.length && !entry.needsConfirmation)
  return { targets, cards, selected, ready }
}
