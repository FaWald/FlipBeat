import Dexie, { type Table } from 'dexie'
import { useEffect, useRef, useState } from 'react'
import { copyEdition, type Edition } from './model'

const db = new Dexie('FlipBeatStudio')
db.version(1).stores({ editions: 'id' })
interface StoredEdition {
  id: string
  revision: string
  edition: Edition
}
const records: Table<StoredEdition, string> = db.table('editions')

type Problem = { type: 'load' | 'save' } | { type: 'conflict'; id: string; latest?: StoredEdition }
type Pending = { id: string; edition: Edition | null }

export function useLibrary() {
  const [editions, setEditions] = useState<Edition[] | null>(null)
  const [pending, setPending] = useState<Pending[]>([])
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
    setPending(queue => [...queue.filter(item => item.id !== edited.id), { id: edited.id, edition: edited }])
  }

  function remove(id: string) {
    setEditions(current => current!.filter(item => item.id !== id))
    setPending(queue => [...queue.filter(item => item.id !== id), { id, edition: null }])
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
      if (next.edition) await records.put({ id, revision, edition: next.edition })
      else await records.delete(id)
      return true
    }).then(saved => {
      if (!saved) return
      if (next.edition) revisions.current.set(id, revision)
      else revisions.current.delete(id)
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
    const local = pending.find(item => item.id === id)?.edition
    if (latest) revisions.current.set(id, latest.revision)
    else revisions.current.delete(id)
    setEditions(items => {
      const remaining = items!.filter(item => item.id !== id)
      return latest ? [latest.edition, ...remaining] : remaining
    })
    setPending(queue => queue.filter(item => item.id !== id))
    setProblem(undefined)
    if (local) {
      const copy = copyEdition(local, suffix)
      save(copy)
      return copy.id
    }
  }

  const deletingConflict = problem?.type === 'conflict'
    && pending.some(item => item.id === problem.id && !item.edition)
  return { editions, save, remove, saving, problem, deletingConflict, retry: () => setProblem(undefined), recover }
}
