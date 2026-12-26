import { useState } from 'react'
import { ArrowLeft, Disc3, Plus } from 'lucide-react'
import { useText } from './language'
import { newCard, reviewCard, type Card, type Edition } from './model'
import { CardPreview } from './CardPreview'

interface EditorProps {
  edition: Edition
  save: (edition: Edition) => void
  close: () => void
}

export function Editor({ edition, save, close }: EditorProps) {
  const { cards } = edition
  const t = useText()
  const [selected, select] = useState(cards[0]?.id)
  const card = cards.find(item => item.id === selected)

  function addCard() {
    const created = newCard()
    save({ ...edition, cards: [...cards, created] })
    select(created.id)
  }

  function updateCard(updated: Card) {
    save({ ...edition, cards: cards.map(item => item.id === updated.id ? updated : item) })
  }

  return (
    <main className="wrap">
      <button className="back" onClick={close}><ArrowLeft />{t.all}</button>
      <div className="row">
        <h1>{edition.name}</h1>
        <button className="primary" onClick={addCard}><Plus />{t.add}</button>
      </div>
      {!cards.length ? <section className="empty panel">
        <Disc3 /><h2>{t.empty}</h2><p>{t.guidance}</p>
      </section> : <div className="workspace">
      <aside className="panel">
      <h2>{t.cards} · {cards.length}</h2>
      <ol>
        {cards.map((item, index) =>
          <li key={item.id}>
            <button onClick={() => select(item.id)} aria-current={item.id === selected}>
              <small>{String(index + 1).padStart(2, '0')}</small>
              <span>{item.title.trim() || t.untitled}<small>{item.artist}</small></span>
              {reviewCard(item).draft && <em>{t.draft}</em>}
            </button>
          </li>
        )}
      </ol>
      </aside>
      {card && <CardEditor key={card.id} card={card} update={updateCard} edition={edition} save={save} />}
      </div>}
    </main>
  )
}

function CardEditor({ card, update, edition, save }: {
  card: Card
  update: (card: Card) => void
  edition: Edition
  save: (edition: Edition) => void
}) {
  const { missing, invalidYear, invalidLink, draft } = reviewCard(card)
  const t = useText()
  return (
    <section className="panel details">
      <div>
      <div className="row"><h2>{t.card}</h2><em className={draft ? '' : 'complete'}>{draft ? t.draft : t.complete}</em></div>
      <label>{t.title}<input value={card.title} onChange={event => update({ ...card, title: event.target.value })} /></label>
      <label>{t.artist}<input value={card.artist} onChange={event => update({ ...card, artist: event.target.value })} /></label>
      <label>{t.releaseYear}<input aria-describedby="hint" inputMode="numeric" value={card.releaseYear} onChange={event => update({ ...card, releaseYear: event.target.value })} /></label>
      <small id="hint">{t.yearHint}</small>
      <label>{t.songLink}<input type="url" placeholder="https://" value={card.songLink} onChange={event => update({ ...card, songLink: event.target.value })} /></label>
      <div className="issues" aria-live="polite">
        {missing.length > 0 && <p>{t.missing}: {missing.map(key => t[key]).join(', ')}</p>}
        {invalidYear && <p>{t.invalidYear}</p>}
        {invalidLink && <p>{t.invalidLink}</p>}
      </div>
      </div>
      <CardPreview card={card} draft={draft} design={edition.design}
        save={design => save({ ...edition, design })} />
    </section>
  )
}
