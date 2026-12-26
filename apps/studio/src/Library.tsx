import { useState } from 'react'
import { ArrowRight, AudioLines, Disc3 } from 'lucide-react'
import { copyEdition, newEdition, reviewCard, type Edition } from './model'
import { useText } from './language'
import { BackupRestore } from './EditionBackup'

interface LibraryProps {
  editions: Edition[]
  open: (edition: Edition) => void
  create: (edition: Edition) => void
  save: (edition: Edition) => void
  remove: (id: string) => void
  importCsv: () => void
}

export function Library({ editions, open, create, save, remove, importCsv }: LibraryProps) {
  const [name, setName] = useState('')
  const [rename, setRename] = useState<{ id: string; name: string }>()
  const t = useText()
  const first = !editions.length
  return (
    <main className="wrap">
      <section className={first ? 'hero' : 'library'}>
      <div>
      {first && <div className="kicker"><AudioLines /> {t.kicker}</div>}
      <h1>{first ? t.first : t.library}{first && <span>.</span>}</h1>
      {first && <p>{t.intro}</p>}
      <form onSubmit={event => {
        event.preventDefault()
        if (name.trim()) create(newEdition(name.trim()))
      }}>
        <label>{t.name}<input placeholder={t.example} value={name} onChange={event => setName(event.target.value)} /></label>
        <button className="primary" disabled={!name.trim()}>{t.create}<ArrowRight /></button>
      </form>
      </div>
      {first && <div className="art" aria-hidden="true">
        <div className="sleeve"><div className="vinyl" /><strong>FlipBeat</strong><AudioLines /></div>
      </div>}
       </section>
      <div className="item-actions">
        <button onClick={importCsv}>{t.csvImport}</button>
      </div>
      <BackupRestore restore={item => create(
        editions.some(existing => existing.id === item.id) ? copyEdition(item, t.copy) : item,
      )} />
      <div className="editions">
        {editions.map(edition =>
          <article className="panel" key={edition.id} aria-label={edition.name}>
            <button className="edition-open" onClick={() => open(edition)}>
              <Disc3 /><span><strong>{edition.name}</strong>
                <small>{t.cards}: {edition.cards.length} · {t.drafts}: {edition.cards.filter(item => reviewCard(item).draft).length}</small>
              </span><ArrowRight />
            </button>
            {rename?.id === edition.id ? <form onSubmit={event => {
              event.preventDefault()
              if (!rename.name.trim()) return
              save({ ...edition, name: rename.name.trim() })
              setRename(undefined)
            }}>
              <label>{t.name}<input autoFocus value={rename.name} onChange={event => setRename({ id: edition.id, name: event.target.value })} /></label>
              <button type="submit" disabled={!rename.name.trim()}>{t.saveName}</button>
              <button type="button" onClick={() => setRename(undefined)}>{t.cancel}</button>
            </form> : <div className="item-actions">
              <button onClick={() => setRename({ id: edition.id, name: edition.name })}>{t.renameEdition}</button>
              <button onClick={() => save(copyEdition(edition, t.copy))}>{t.duplicateEdition}</button>
              <button onClick={() => { if (window.confirm(`${t.confirmEdition}\n${edition.name}`)) remove(edition.id) }}>{t.deleteEdition}</button>
            </div>}
          </article>
        )}
      </div>
    </main>
  )
}
