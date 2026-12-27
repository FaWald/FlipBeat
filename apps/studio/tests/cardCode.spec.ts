import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { encodeV1Card, readV1Card } from '../src/cardCode'

const examples: {
  valid: { name: string; payload: string; links: string[]; destinations: Record<string, string> }[]
  invalid: string[]
} = JSON.parse(readFileSync(new URL('../../../shared/card-codes/v1.json', import.meta.url), 'utf8'))

test('Studio emits the shared V1 QR format and rejects ambiguous sources', () => {
  for (const { name, payload, links, destinations } of examples.valid) {
    expect(encodeV1Card(links), name).toBe(payload)
    expect(encodeV1Card([...links].reverse()), name).toBe(payload)
    expect(readV1Card(payload), name).toEqual(destinations)
  }
  for (const payload of examples.invalid) {
    expect(readV1Card(payload), JSON.stringify(payload)).toBeUndefined()
  }
  const spotify = examples.valid[0].links[0]
  expect(encodeV1Card([spotify, spotify])).toBeUndefined()
  expect(encodeV1Card([spotify, 'https://spotify.link/unresolved'])).toBeUndefined()
  expect(encodeV1Card([])).toBeUndefined()
  expect(readV1Card(examples.valid[0].payload.replace('FLIPBEAT-V1', 'FLIPBEAT-DRAFT-1'))).toBeUndefined()
})
