import { useState } from 'react'
import { ArrowRight, AudioLines, Disc3 } from 'lucide-react'
import { newEdition, reviewCard, type Edition } from './model'
import { useText } from './language'

interface LibraryProps {
  editions: Edition[]
  open: (edition: Edition) => void
  create: (edition: Edition) => void
}

export function Library({ editions, open, create }: LibraryProps) {
  const [name, setName] = useState('')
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
      <div className="editions">
        {editions.map(edition =>
          <button key={edition.id} onClick={() => open(edition)}>
            <Disc3 /><span><strong>{edition.name}</strong>
              <small>{t.cards}: {edition.cards.length} · {t.drafts}: {edition.cards.filter(item => reviewCard(item).draft).length}</small>
            </span><ArrowRight />
          </button>
        )}
      </div>
    </main>
  )
}
