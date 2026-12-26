import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { encodeDraftCard, readDraftCard } from '../src/cardCode'

const examples: {
  valid: { name: string; payload: string; links: string[]; destinations: Record<string, string> }[]
  invalid: string[]
} = JSON.parse(readFileSync(new URL('../../../shared/card-codes/draft-v1.json', import.meta.url), 'utf8'))

test('Studio emits the shared draft QR format and rejects ambiguous sources', () => {
  for (const { name, payload, links, destinations } of examples.valid) {
    expect(encodeDraftCard(links), name).toBe(payload)
    expect(encodeDraftCard([...links].reverse()), name).toBe(payload)
    expect(readDraftCard(payload), name).toEqual(destinations)
  }
  for (const payload of examples.invalid) {
    expect(readDraftCard(payload), JSON.stringify(payload)).toBeUndefined()
  }
  const spotify = examples.valid[0].links[0]
  expect(encodeDraftCard([spotify, spotify])).toBeUndefined()
  expect(encodeDraftCard([spotify, 'https://spotify.link/unresolved'])).toBeUndefined()
  expect(encodeDraftCard([])).toBeUndefined()
})
