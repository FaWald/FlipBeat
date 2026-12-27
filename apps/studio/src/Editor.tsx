import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Disc3, Plus } from 'lucide-react'
import { useText } from './language'
import { copyCard, newCard, reviewCard, type Card, type Edition } from './model'
import { CardPreview } from './CardPreview'
import { CardIssues } from './CardIssues'
import { PrintReview } from './PrintReview'
import { readSongLink } from './songLinks'
import { BackupDownload } from './EditionBackup'
import { readEditionLogo } from './editionLogo'

interface EditorProps {
  edition: Edition
  editions: Edition[]
  save: (edition: Edition) => void
  close: () => void
}

export function Editor({ edition, editions, save, close }: EditorProps) {
  const { cards } = edition
  const t = useText()
  const [selected, select] = useState(cards[0]?.id)
  const [printing, setPrinting] = useState(false)
  const printButton = useRef<HTMLButtonElement>(null)
  const focusOnReturn = useRef<'card' | 'button' | null>(null)
  const [logoProblem, setLogoProblem] = useState(false)
  const latestEdition = useRef(edition)
  const logoRequest = useRef(0)
  const card = cards.find(item => item.id === selected) ?? cards[0]

  useLayoutEffect(() => { latestEdition.current = edition }, [edition])
  useLayoutEffect(() => () => { logoRequest.current += 1 }, [])

  useLayoutEffect(() => {
    if (!printing && focusOnReturn.current === 'button') printButton.current?.focus()
    if (!printing) focusOnReturn.current = null
  }, [printing])

  function appendCard(created: Card) {
    save({ ...edition, cards: [...cards, created] })
    select(created.id)
  }

  function updateCard(updated: Card) {
    save({ ...edition, cards: cards.map(item => item.id === updated.id ? updated : item) })
  }

  if (printing) return <PrintReview edition={edition} save={save}
    close={() => { focusOnReturn.current = 'button'; setPrinting(false) }}
    edit={id => { focusOnReturn.current = 'card'; select(id); setPrinting(false) }} />

  return (
    <main className="wrap">
      <button className="back" onClick={close}><ArrowLeft />{t.all}</button>
      <div className="row">
        <h1>{edition.name}</h1>
        <div className="item-actions">
          <button ref={printButton} onClick={() => setPrinting(true)}>{t.printReview}</button>
          <BackupDownload edition={edition} />
          <button className="primary" onClick={() => appendCard(newCard())}><Plus />{t.add}</button>
        </div>
      </div>
      <div className="item-actions edition-art">
        <label>{t.logoUpload}
          <input type="file" accept="image/png,.png" onChange={async event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (!file) return
            const request = ++logoRequest.current
            const logo = await readEditionLogo(file)
            if (request !== logoRequest.current) return
            setLogoProblem(!logo)
            if (logo) save({ ...latestEdition.current, logo })
          }} />
        </label>
        {edition.logo && <button onClick={() => {
          logoRequest.current += 1
          save({ ...edition, logo: undefined })
          setLogoProblem(false)
        }}>{t.logoRemove}</button>}
        {logoProblem && <p role="alert" className="issues">{t.logoInvalid}</p>}
      </div>
      {!cards.length ? <section className="empty panel">
        <Disc3 /><h2>{t.empty}</h2><p>{t.guidance}</p>
      </section> : <div className="workspace">
      <aside className="panel">
      <h2>{t.cards} · {cards.length}</h2>
      <ol>
        {cards.map((item, index) =>
          <li key={item.id}>
            <button onClick={() => select(item.id)} aria-current={item.id === card?.id}>
              <small>{String(index + 1).padStart(2, '0')}</small>
              <span>{item.title.trim() || t.untitled}<small>{item.artist}</small></span>
              {reviewCard(item).draft && <em>{t.draft}</em>}
            </button>
          </li>
        )}
      </ol>
      </aside>
      {card && <CardEditor key={card.id} card={card} update={updateCard} edition={edition} save={save}
        focusTitle={focusOnReturn.current === 'card'}
        destinations={editions.filter(item => item.id !== edition.id)}
        duplicate={() => appendCard(copyCard(card))}
        remove={() => {
          if (window.confirm(`${t.confirmCard}\n${card.title.trim() || t.untitled}`)) {
            save({
              ...edition,
              cards: cards.filter(item => item.id !== card.id),
              excludedCards: edition.excludedCards?.filter(id => id !== card.id),
            })
          }
        }} />}
      </div>}
    </main>
  )
}

function CardEditor({ card, update, edition, save, destinations, duplicate, remove, focusTitle }: {
  card: Card
  update: (card: Card) => void
  edition: Edition
  save: (edition: Edition) => void
  destinations: Edition[]
  duplicate: () => void
  remove: () => void
  focusTitle: boolean
}) {
  const { draft, sources } = reviewCard(card)
  const t = useText()
  const [destinationId, setDestination] = useState('')
  const [copied, setCopied] = useState(false)
  const [linkInputs, setLinkInputs] = useState<Partial<Record<'songLink' | 'additionalLink', string>>>({})
  const destination = destinations.find(item => item.id === destinationId)
  function linkField(field: 'songLink' | 'additionalLink', label: string) {
    const value = linkInputs[field] ?? card[field] ?? ''
    return <label>{label}<input type="url" placeholder="https://" value={value}
      onChange={event => {
        const raw = event.target.value
        const link = readSongLink(raw)
        const nextInputs = { ...linkInputs, [field]: raw }
        setLinkInputs(nextInputs)
        update({ ...card, [field]: link?.url ?? '', sameRecording: false,
          needsLinkReview: Object.values(nextInputs).some(input => input?.trim() && !readSongLink(input)) })
      }}
      onBlur={() => {
        if (!value.trim() || readSongLink(value)) setLinkInputs(current => ({ ...current, [field]: undefined }))
      }} />
    </label>
  }
  return (
    <section className="panel details">
      <div>
      <div className="row"><h2>{t.card}</h2><em className={draft ? '' : 'complete'}>{draft ? t.draft : t.complete}</em></div>
      <label>{t.title}<input autoFocus={focusTitle} value={card.title} onChange={event => update({ ...card, title: event.target.value })} /></label>
      <label>{t.artist}<input value={card.artist} onChange={event => update({ ...card, artist: event.target.value })} /></label>
      <label>{t.releaseYear}<input aria-describedby="hint" inputMode="numeric" value={card.releaseYear} onChange={event => update({ ...card, releaseYear: event.target.value })} /></label>
      <small id="hint">{t.yearHint}</small>
      {linkField('songLink', t.songLink)}
      {linkField('additionalLink', t.additionalLink)}
      {sources.size === 2 && <label className="check-option">
        <input type="checkbox" checked={Boolean(card.sameRecording)}
          onChange={event => update({ ...card, sameRecording: event.target.checked })} />
        {t.sameRecording}
      </label>}
      <div className="issues" aria-live="polite">
        <CardIssues card={card} />
      </div>
      <div className="item-actions">
        <button onClick={duplicate}>{t.duplicateCard}</button>
        <button onClick={remove}>{t.deleteCard}</button>
      </div>
      {destinations.length > 0 && <>
        <label>{t.copyDestination}
          <select value={destinationId} onChange={event => { setDestination(event.target.value); setCopied(false) }}>
            <option value="">{t.chooseEdition}</option>
            {destinations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <div className="item-actions">
          <button disabled={!destination} onClick={() => {
            if (!destination) return
            save({ ...destination, cards: [...destination.cards, copyCard(card)] })
            setCopied(true)
          }}>{t.copyCard}</button>
          {copied && <span role="status">{t.cardCopied}</span>}
        </div>
      </>}
      </div>
      <CardPreview card={card} draft={draft} design={edition.design} logo={edition.logo}
        targets={edition.targets} settings={edition.printSettings}
        save={design => save({ ...edition, design })} />
    </section>
  )
}
