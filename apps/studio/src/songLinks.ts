export const services = ['spotify', 'appleMusic'] as const
export type MusicService = typeof services[number]
export const serviceNames = { spotify: 'Spotify', appleMusic: 'Apple Music' } as const

const spotifyTrack = /^https:\/\/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?track\/([a-zA-Z0-9]{22})\/?(?:\?si=[a-zA-Z0-9_-]{1,128})?$/
const appleTrack = /^https:\/\/music\.apple\.com\/([a-z]{2})\/(album|song)\/([a-zA-Z0-9._~%!-]+)\/([0-9]{1,24})\/?(?:\?([a-zA-Z0-9._~%=&+\-]{1,512}))?$/

type SongLink = { service: 'spotify'; id: string; url: string }
  | { service: 'appleMusic'; id: string; url: string; storefront: string }

export function readSongLink(value: string): SongLink | undefined {
  const link = value.trim()
  const spotifyId = spotifyTrack.exec(link)?.[1]
  if (spotifyId) return { service: 'spotify', id: spotifyId, url: `https://open.spotify.com/track/${spotifyId}` }
  const apple = appleTrack.exec(link)
  if (!apple) return
  const [, storefront, type, rawSlug, pageId] = apple
  let slug: string
  try {
    slug = decodeURIComponent(rawSlug)
  } catch {
    return
  }
  if (slug === '.' || slug === '..' || /[/\\\x00-\x1f\x7f]/.test(slug)) return
  const selectors = new URLSearchParams(apple[5]).getAll('i')
  const isAlbum = type === 'album'
  if (isAlbum ? selectors.length !== 1 || !/^\d{1,24}$/.test(selectors[0]) : selectors.length !== 0) return
  const encodedSlug = encodeURIComponent(slug).replace(/['()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
  return {
    service: 'appleMusic',
    storefront,
    id: isAlbum ? selectors[0] : pageId,
    url: `https://music.apple.com/${storefront}/${type}/${encodedSlug}/${pageId}${isAlbum ? `?i=${selectors[0]}` : ''}`,
  }
}
