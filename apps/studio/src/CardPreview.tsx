import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AudioLines, Disc3 } from 'lucide-react'
import { defaultDesign, type Card, type CardDesign } from './model'
import { useText } from './language'

export function CardPreview({ card, draft, design = defaultDesign, save, logo }: {
  card: Card
  draft: boolean
  design?: CardDesign
  save: (design: CardDesign) => void
  logo?: Blob
}) {
  const t = useText()
  const answer = useRef<HTMLDivElement>(null)
  const [clipped, setClipped] = useState(false)
  const [logoUrl, setLogoUrl] = useState<string>()

  useEffect(() => {
    const url = logo ? URL.createObjectURL(logo) : undefined
    setLogoUrl(url)
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [logo])

  useLayoutEffect(() => {
    const text = answer.current!.querySelectorAll('span')
    function check() {
      setClipped(Array.from(text).some(item => item.scrollHeight > item.clientHeight))
    }
    const observer = new ResizeObserver(check)
    text.forEach(item => observer.observe(item))
    check()
    document.fonts.addEventListener('loadingdone', check)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', check)
    }
  }, [card.title, card.artist, design])

  return (
    <div className="card-preview">
      <label>{t.layout}
        <select value={design.layout} onChange={event => save({ ...design, layout: event.target.value as CardDesign['layout'] })}>
          <option value="record">{t.record}</option>
          <option value="stack">{t.stack}</option>
        </select>
      </label>
      <label>{t.colors}
        <select value={design.colors} onChange={event => save({ ...design, colors: event.target.value as CardDesign['colors'] })}>
          <option value="electric">{t.electric}</option>
          <option value="dusk">{t.dusk}</option>
          <option value="paper">{t.paper}</option>
        </select>
      </label>
      <label>{t.font}
        <select value={design.font} onChange={event => save({ ...design, font: event.target.value as CardDesign['font'] })}>
          <option value="display">{t.display}</option>
          <option value="sans">{t.sans}</option>
        </select>
      </label>
      <div className={`card-faces ${design.layout} ${design.colors} ${design.font}`}>
        <figure aria-label={t.scannable}>
          <div className="scannable">
            {logoUrl ? <img src={logoUrl} alt={t.logo} /> : <AudioLines aria-hidden="true" />}
            <div className="qr-space">{t.qrPreview}</div>
            <strong>FlipBeat</strong>
          </div>
          <figcaption>{t.scannable}</figcaption>
        </figure>
        <figure aria-label={t.answer}>
          <div className="answer" ref={answer}>
            <Disc3 aria-hidden="true" />
            <span>{card.artist}</span>
            <strong>{card.releaseYear || '····'}</strong>
            <span>{card.title || t.untitled}</span>
          </div>
          <figcaption>{t.answer}</figcaption>
        </figure>
      </div>
      <small>{t.spoiler}</small>
      <div className="issues" aria-live="polite">
        {draft && <p>{t.draftPrint}</p>}
        {clipped && <p>{t.clipped}</p>}
      </div>
    </div>
  )
}
