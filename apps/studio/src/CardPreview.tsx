import { memo, useEffect, useState } from 'react'
import { AudioLines, Disc3 } from 'lucide-react'
import { defaultDesign, defaultPrintSettings, type Card, type CardDesign, type PrintSettings } from './model'
import { printCardCode } from './cardCode'
import type { MusicService } from './songLinks'
import { cardArtwork } from './cardArtwork'
import { qrSizeMm } from './printLayout'
import { useText } from './language'
import { qrSymbol } from './qrSymbol'

const defaultTargets: MusicService[] = ['spotify']

export function CardPreview({ card, draft, design = defaultDesign, save, logo, targets = defaultTargets,
  settings = defaultPrintSettings }: {
  card: Card
  draft: boolean
  design?: CardDesign
  save: (design: CardDesign) => void
  logo?: Blob
  targets?: MusicService[]
  settings?: PrintSettings
}) {
  const t = useText()
  const [logoUrl, setLogoUrl] = useState<string>()
  const [art, setArt] = useState<{ front: string; back?: string }>()
  const qrPayload = !draft && (targets.length === 1 || card.sameRecording) ? printCardCode(card, targets) : undefined
  const qrWidth = qrSizeMm(settings) / settings.cardWidthMm * 100
  const trimStyle = { aspectRatio: `${settings.cardWidthMm} / ${settings.cardHeightMm}` }

  useEffect(() => {
    const url = logo ? URL.createObjectURL(logo) : undefined
    setLogoUrl(url)
    return () => { if (url) URL.revokeObjectURL(url) }
  }, [logo])

  useEffect(() => {
    let active = true
    const urls: string[] = []
    setArt(undefined)
    void (async () => {
      const { cardWidthMm, cardHeightMm } = settings
      const dpi = Math.min(150, 400 * 25.4 / Math.max(cardWidthMm, cardHeightMm))
      const renderer = await cardArtwork(design, logo, dpi, `FlipBeat ${card.title} ${card.artist} ${card.releaseYear}`)
      try {
        if (!active) return
        const trim = { ...settings, bleedMm: 0 }
        const front = await renderer.face(trim)
        const back = await renderer.face(trim, card)
        if (!active || !front) return
        const frontUrl = URL.createObjectURL(front)
        const backUrl = back && URL.createObjectURL(back)
        urls.push(frontUrl)
        if (backUrl) urls.push(backUrl)
        setArt({ front: frontUrl, back: backUrl })
      } finally { renderer.dispose() }
    })().catch(() => { if (active) setArt(undefined) })
    return () => {
      active = false
      urls.forEach(url => URL.revokeObjectURL(url))
    }
  }, [card.title, card.artist, card.releaseYear, design, logo, settings])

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
          <option value="monochrome">{t.monochrome}</option>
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
          <div className={`scannable${art ? ' rendered-face' : ''}`} style={trimStyle}>
            {art && <img className="face-artwork" src={art.front} alt="" />}
            <div className={`face-description${art ? ' visually-hidden' : ''}`}>
              {logoUrl && (design.colors !== 'monochrome' || art) ? <img src={logoUrl} alt={t.logo} /> : <AudioLines aria-hidden="true" />}
              <strong>FlipBeat</strong>
            </div>
            {qrPayload ? <CardQr payload={qrPayload} label={t.v1Qr} width={qrWidth} /> : <div className="qr-space">{t.qrPreview}</div>}
          </div>
          <figcaption>{t.scannable}{qrPayload && ` · ${t.v1Qr}`}</figcaption>
        </figure>
        <figure aria-label={t.answer}>
          <div className={`answer${art?.back ? ' rendered-face' : ''}`} style={trimStyle}>
            {art?.back && <img className="face-artwork" src={art.back} alt="" />}
            <div className={`face-description${art?.back ? ' visually-hidden' : ''}`}>
              <Disc3 aria-hidden="true" />
              <span>{card.artist}</span>
              <strong>{card.releaseYear || '····'}</strong>
              <span>{card.title || t.untitled}</span>
            </div>
          </div>
          <figcaption>{t.answer}</figcaption>
        </figure>
      </div>
      <small>{t.spoiler}</small>
      <div className="issues" aria-live="polite">
        {draft && <p>{t.draftPrint}</p>}
        {art && !art.back && <p>{t.clipped}</p>}
      </div>
    </div>
  )
}

const CardQr = memo(function CardQr({ payload, label, width }: { payload: string; label: string; width: number }) {
  const { size, path } = qrSymbol(payload)
  return <svg className="qr-code" style={{ width: `${width}%` }} role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`}>
    <rect width={size} height={size} fill="white" />
    <path d={path} fill="black" shapeRendering="crispEdges" />
  </svg>
})
