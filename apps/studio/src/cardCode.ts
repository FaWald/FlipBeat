import { readSongLink, type MusicService } from './songLinks'

const draftHeader = 'FLIPBEAT-DRAFT-1'
const draftPayload = /^FLIPBEAT-DRAFT-1\|(?:S:([a-zA-Z0-9]{22})(?:\|A:([a-z]{2}):([0-9]{1,24}))?|A:([a-z]{2}):([0-9]{1,24}))$/

export function encodeDraftCard(songLinks: readonly string[]): string | undefined {
  if (!songLinks.length || songLinks.length > 2) return
  const references = new Map<MusicService, string>()
  for (const value of songLinks) {
    const track = readSongLink(value)
    if (!track || references.has(track.service)) return
    references.set(track.service, track.service === 'spotify'
      ? `S:${track.id}`
      : `A:${track.storefront}:${track.id}`)
  }
  return [draftHeader, references.get('spotify'), references.get('appleMusic')].filter(Boolean).join('|')
}

export function readDraftCard(payload: string): Partial<Record<MusicService, string>> | undefined {
  const match = draftPayload.exec(payload)
  if (!match || match[0] !== payload) return
  const [, spotify, sharedStorefront, sharedApple, singleStorefront, singleApple] = match
  const apple = sharedApple ?? singleApple
  const storefront = sharedStorefront ?? singleStorefront
  const destinations: Partial<Record<MusicService, string>> = {}
  if (spotify) destinations.spotify = `https://open.spotify.com/track/${spotify}`
  if (apple) destinations.appleMusic = `https://music.apple.com/${storefront}/song/${apple}`
  return destinations
}
