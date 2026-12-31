import { useEffect, useRef, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import { CardIssues } from './CardIssues'
import { useText } from './language'
import { defaultPrintSettings, reviewPrint, type Edition } from './model'
import { services, serviceNames } from './songLinks'
import { exceedsPrintBudget, minQrModuleMm, printLayout, printOutput, qrSizeMm } from './printLayout'
import { PrintOptions } from './PrintOptions'
import { downloadFile } from './download'
import { printCardCode } from './cardCode'
import { v1QrSize } from './qrSymbol'

const printFilenames = {
  calibration: 'flipbeat-calibration.pdf',
  combined: 'flipbeat-cards.pdf',
  individual: 'flipbeat-cards.zip',
  manualDuplex: 'flipbeat-manual-duplex.zip',
}

export function PrintReview({ edition, save, close, edit }: {
  edition: Edition
  save: (edition: Edition) => void
  close: () => void
  edit: (id: string) => void
}) {
  const t = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState('')
  const exporting = useRef(false)
  useEffect(() => heading.current?.focus(), [])
  const { targets, selected, cards, ready } = reviewPrint(edition)
  const settings = edition.printSettings ?? defaultPrintSettings
  const { paperWidthMm, paperHeightMm, cardWidthMm, cardHeightMm } = settings
  const separateSheets = settings.mode === 'separateSheets'
  const manualDuplex = printOutput(settings) === 'manualDuplex'
  const bindingEdge = settings.binding === 'longEdge' ? t.longEdge : t.shortEdge
  const duplexCalibration = manualDuplex ? t.manualDuplexCalibration : t.calibrationInstructions
  const calibrationInstructions = separateSheets ? t.separateSheetsCalibration : `${duplexCalibration} ${bindingEdge}.`
  const layout = printLayout(settings)
  const unreadable = new Set(selected.flatMap(({ card }) => {
    const payload = printCardCode(card, targets)
    return payload && qrSizeMm(settings) / v1QrSize(payload) < minQrModuleMm ? [card.id] : []
  }))
  const tooMany = exceedsPrintBudget(selected.length, settings)
  const canExport = ready && layout && unreadable.size === 0 && !tooMany
  const pairs = layout ? Math.ceil(selected.length / layout.perSheet) : 0
  const pages = 2 * pairs
  const sheets = separateSheets ? pages : pairs

  async function exportPdf(calibration = false) {
    if (exporting.current || !(calibration ? layout : canExport)) return
    exporting.current = true
    setBusy(true)
    setFailure('')
    try {
      const { exportPrintPdf, PrintError } = await import('./printPdf')
      try {
        const blob = await exportPrintPdf(edition, settings, calibration ? calibrationInstructions : undefined)
        downloadFile(printFilenames[printOutput(settings, calibration)], blob)
      } catch (error) {
        if (!(error instanceof PrintError)) throw error
        const message = { layout: t.printImpossible, selection: t.printBlocked, limit: t.printLimit, qr: t.printQrError, artwork: t.printArtworkError }
        setFailure(`${message[error.kind]}${error.card ? `: ${error.card}` : ''}`)
      }
    } catch {
      setFailure(t.printExportError)
    } finally {
      exporting.current = false
      setBusy(false)
    }
  }
  return (
    <main className="wrap">
      <button className="back" onClick={close} disabled={busy}><ArrowLeft />{t.backToCards}</button>
      <h1 ref={heading} tabIndex={-1}>{t.printReview} · {edition.name}</h1>
      <section className="panel print-review">
        <p>{t.paperSize}: {paperWidthMm} × {paperHeightMm} mm · {t.cardSize}: {cardWidthMm} × {cardHeightMm} mm</p>
        <PrintOptions settings={settings} disabled={busy} save={printSettings => {
          setFailure('')
          save({ ...edition, printSettings })
        }} />
        {layout && <p>{t.printGrid}: {layout.columns} × {layout.rows} · {t.perSheet}: {layout.perSheet} · {t.sheets}: {sheets} · {t.pages}: {pages}</p>}
        <fieldset disabled={busy}>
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
          <strong>{canExport ? t.printReady : t.printBlocked}</strong>
          {targets.map(service => <span key={service}>
            {serviceNames[service]}: {selected.filter(entry => entry.review.sources.has(service)).length} / {selected.length}
          </span>)}
          {selected.length === 0 && <span>{t.noPrintCards}</span>}
        </div>
        {!layout && <p className="issues">{t.printImpossible}</p>}
        {tooMany && <p className="issues">{t.printLimit}</p>}
        {failure && <p role="alert" className="issues">{failure}</p>}
        {busy && <p role="status">{t.printWorking}</p>}
        <div className="item-actions">
          <button className="primary" onClick={() => void exportPdf()} disabled={busy || !canExport}>
            {manualDuplex ? t.downloadManualDuplex : t.downloadPdf}
          </button>
          <button onClick={() => void exportPdf(true)} disabled={busy || !layout}>{t.downloadCalibration}</button>
        </div>
        <p>
          {calibrationInstructions}
          {separateSheets && ` ${t.separateSheetsInstructions}`}
          {manualDuplex && ` ${t.manualDuplexInstructions}`}
          {manualDuplex && layout && ` ${layout.sheetNumber ? t.manualDuplexPrintedNumbers : t.manualDuplexPageNumbers}`}
        </p>
        <ul className="print-cards">
          {cards.map(({ card, included, missingTargets, needsConfirmation }) => {
            const title = card.title.trim() || t.untitled
            return <li key={card.id}>
              <label className="check-option">
                <input type="checkbox" checked={included} disabled={busy} aria-label={`${t.includeCard} ${title}`}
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
                {unreadable.has(card.id) && <p>{t.printQrTooSmall}</p>}
              </div>
              <button disabled={busy} onClick={() => edit(card.id)}>{t.editCard} {title}</button>
            </li>
          })}
        </ul>
      </section>
    </main>
  )
}
