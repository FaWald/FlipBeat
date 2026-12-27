import { readSongLink, type MusicService } from './songLinks'
import type { Card } from './model'

const v1Header = 'FLIPBEAT-V1'
const v1Payload = /^FLIPBEAT-V1\|(?:S:([a-zA-Z0-9]{22})(?:\|A:([a-z]{2}):([0-9]{1,24}))?|A:([a-z]{2}):([0-9]{1,24}))$/

export function encodeV1Card(songLinks: readonly string[]): string | undefined {
  if (!songLinks.length || songLinks.length > 2) return
  const references = new Map<MusicService, string>()
  for (const value of songLinks) {
    const track = readSongLink(value)
    if (!track || references.has(track.service)) return
    references.set(track.service, track.service === 'spotify'
      ? `S:${track.id}`
      : `A:${track.storefront}:${track.id}`)
  }
  return [v1Header, references.get('spotify'), references.get('appleMusic')].filter(Boolean).join('|')
}

export function readV1Card(payload: string): Partial<Record<MusicService, string>> | undefined {
  const match = v1Payload.exec(payload)
  if (!match || match[0] !== payload) return
  const [, spotify, sharedStorefront, sharedApple, singleStorefront, singleApple] = match
  const apple = sharedApple ?? singleApple
  const storefront = sharedStorefront ?? singleStorefront
  const destinations: Partial<Record<MusicService, string>> = {}
  if (spotify) destinations.spotify = `https://open.spotify.com/track/${spotify}`
  if (apple) destinations.appleMusic = `https://music.apple.com/${storefront}/song/${apple}`
  return destinations
}

export function printCardCode(card: Card, targets: readonly MusicService[]) {
  const links: string[] = []
  for (const service of targets) {
    const link = [card.songLink, card.additionalLink ?? ''].find(value => readSongLink(value)?.service === service)
    if (!link) return
    links.push(link)
  }
  return encodeV1Card(links)
}
