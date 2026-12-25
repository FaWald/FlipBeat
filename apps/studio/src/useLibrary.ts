import Dexie, { type Table } from 'dexie'
import { useEffect, useRef, useState } from 'react'
import type { Edition } from './model'

const db = new Dexie('FlipBeatStudio')
db.version(1).stores({ editions: 'id' })
interface StoredEdition {
  id: string
  revision: string
  edition: Edition
}
const records: Table<StoredEdition, string> = db.table('editions')

type Problem = { type: 'load' | 'save' } | { type: 'conflict'; id: string; latest?: StoredEdition }

export function useLibrary() {
  const [editions, setEditions] = useState<Edition[] | null>(null)
  const [pending, setPending] = useState<Edition[]>([])
  const [problem, setProblem] = useState<Problem>()
  const revisions = useRef(new Map<string, string>())
  const [writing, setWriting] = useState(false)

  useEffect(() => {
    if (editions || problem) return
    records.toArray().then(items => {
      revisions.current = new Map(items.map(item => [item.id, item.revision]))
      setEditions(items.map(item => item.edition).sort((a, b) => b.updatedAt - a.updatedAt))
    }).catch(() => setProblem({ type: 'load' }))
  }, [editions, problem])

  function save(edition: Edition) {
    const edited = { ...edition, updatedAt: Date.now() }
    setEditions(current => [edited, ...current!.filter(item => item.id !== edited.id)])
    setPending(queue => [...queue.filter(item => item.id !== edited.id), edited])
  }

  const next = pending[0]
  useEffect(() => {
    if (!next || problem || writing) return
    setWriting(true)
    const { id } = next
    const revision = crypto.randomUUID()
    // Compare and write in the same transaction so a stale tab cannot overwrite changes.
    db.transaction('rw', records, async () => {
      const latest = await records.get(id)
      if (latest?.revision !== revisions.current.get(id)) {
        setProblem({ type: 'conflict', id, latest })
        return false
      }
      await records.put({ id, revision, edition: next })
      return true
    }).then(saved => {
      if (!saved) return
      revisions.current.set(id, revision)
      // A newer edit may have replaced this snapshot during the write.
      setPending(queue => queue.filter(item => item !== next))
    }).catch(() => setProblem({ type: 'save' }))
      .finally(() => setWriting(false))
  }, [next, problem, writing])

  const saving = Boolean(next)
  useEffect(() => {
    if (!saving) return
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saving])

  function recover(suffix: string) {
    if (problem?.type !== 'conflict') return
    const { id, latest } = problem
    const local = pending.find(item => item.id === id)!
    const copy = {
      ...local, id: crypto.randomUUID(), name: `${local.name} (${suffix})`,
      cards: local.cards.map(card => ({ ...card, id: crypto.randomUUID() })),
    }
    if (latest) revisions.current.set(id, latest.revision)
    setEditions(items => items!.flatMap(item => item.id !== id ? [item] : latest ? [latest.edition] : []))
    setPending(queue => queue.filter(item => item.id !== id))
    save(copy)
    setProblem(undefined)
    return copy.id
  }

  return { editions, save, saving, problem, retry: () => setProblem(undefined), recover }
}
