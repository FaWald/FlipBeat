import { useEffect, useRef } from 'react'
import { ArrowLeft } from 'lucide-react'
import { CardIssues } from './CardIssues'
import { useText } from './language'
import { defaultPrintSettings, reviewPrint, type Edition } from './model'
import { services, serviceNames } from './songLinks'

export function PrintReview({ edition, save, close, edit }: {
  edition: Edition
  save: (edition: Edition) => void
  close: () => void
  edit: (id: string) => void
}) {
  const t = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const { targets, selected, cards, ready } = reviewPrint(edition)
  const { paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm } = edition.printSettings ?? defaultPrintSettings
  return (
    <main className="wrap">
      <button className="back" onClick={close}><ArrowLeft />{t.backToCards}</button>
      <h1 ref={heading} tabIndex={-1}>{t.printReview} · {edition.name}</h1>
      <section className="panel print-review">
        <p>{t.paperSize}: {paperWidthMm} × {paperHeightMm} mm · {t.cardSize}: {cardWidthMm} × {cardHeightMm} mm</p>
        <fieldset>
          <legend>{t.targets}</legend>
          {services.map(service => {
            const checked = targets.includes(service)
            return <label className="check-option" key={service}>
              <input type="checkbox" checked={checked} disabled={checked && targets.length === 1}
                onChange={event => save({
                  ...edition,
                  targets: event.target.checked ? [...targets, service] : targets.filter(item => item !== service),
                })} />
              {serviceNames[service]}
            </label>
          })}
        </fieldset>
        <div className="item-actions" role="status">
          <strong>{ready ? t.printReady : t.printBlocked}</strong>
          {targets.map(service => <span key={service}>
            {serviceNames[service]}: {selected.filter(entry => entry.review.sources.has(service)).length} / {selected.length}
          </span>)}
          {selected.length === 0 && <span>{t.noPrintCards}</span>}
        </div>
        <ul className="print-cards">
          {cards.map(({ card, included, missingTargets, needsConfirmation }) => {
            const title = card.title.trim() || t.untitled
            return <li key={card.id}>
              <label className="check-option">
                <input type="checkbox" checked={included} aria-label={`${t.includeCard} ${title}`}
                  onChange={event => save({
                    ...edition,
                    excludedCards: event.target.checked
                      ? (edition.excludedCards ?? []).filter(id => id !== card.id)
                      : [...(edition.excludedCards ?? []), card.id],
                  })} />
                {title}
              </label>
              <div className="issues">
                <CardIssues card={card} />
                {missingTargets.length > 0 && <p>{t.missingTargets}: {missingTargets.map(service => serviceNames[service]).join(', ')}</p>}
                {needsConfirmation && <p>{t.confirmSources}</p>}
              </div>
              <button onClick={() => edit(card.id)}>{t.editCard} {title}</button>
            </li>
          })}
        </ul>
      </section>
    </main>
  )
}
