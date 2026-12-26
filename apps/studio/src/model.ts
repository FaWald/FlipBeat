export interface Card {
  id: string
  title: string
  artist: string
  releaseYear: string
  songLink: string
}

export interface Edition {
  id: string
  name: string
  cards: Card[]
  updatedAt: number
  design?: CardDesign
}

export interface CardDesign {
  layout: 'record' | 'stack'
  colors: 'electric' | 'dusk' | 'paper'
  font: 'display' | 'sans'
}

export const defaultDesign: CardDesign = { layout: 'record', colors: 'electric', font: 'display' }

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
  return {
    ...edition,
    id: crypto.randomUUID(),
    name: `${edition.name} (${suffix})`,
    cards: edition.cards.map(copyCard),
  }
}

const fields = ['title', 'artist', 'releaseYear', 'songLink'] as const

// Completeness for editing. No service lookup or print approval.
export function reviewCard(card: Card) {
  const missing = fields.filter(field => !card[field].trim())
  const year = card.releaseYear.trim()
  const link = card.songLink.trim()
  const invalidYear = Boolean(year) && !/^[1-9]\d{3}$/.test(year)
  const invalidLink = Boolean(link) && (!URL.canParse(link) || !/^https:\/\/\S+$/i.test(link))
  return { missing, invalidYear, invalidLink, draft: missing.length > 0 || invalidYear || invalidLink }
}
