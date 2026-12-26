import { useState } from 'react'
import { ArrowLeft, Download } from 'lucide-react'
import { csvFields, maxCsvBytes, readCsv, songLinkKey, writeCsv, type CsvRow } from './csv'
import { CardIssues } from './CardIssues'
import { newEdition, reviewCard, type Card, type Edition } from './model'
import { readSongLink } from './songLinks'
import { downloadFile } from './download'
import { useText } from './language'

const pageSize = 25
const example = 'title,artist,releaseYear,songLink,kind,originalReleaseYear\n"Example, Live","Example Band",2020,,track,1984\n'

function downloadCsv(filename: string, text: string) {
  downloadFile(filename, new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }))
}

export function CsvImport({ editions, confirm, close }: {
  editions: Edition[]
  confirm: (edition: Edition) => void
  close: () => void
}) {
  const t = useText()
  const [rows, setRows] = useState<CsvRow[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [name, setName] = useState('')
  const [comparisonId, setComparison] = useState('')
  const [page, setPage] = useState(0)
  const comparison = editions.find(item => item.id === comparisonId)
  const seen = new Map<string, number>()
  for (const card of comparison?.cards ?? []) {
    for (const url of [card.songLink, card.additionalLink ?? '']) {
      const key = songLinkKey(url)
      if (key) seen.set(key, 1)
    }
  }
  for (const row of rows) {
    const key = songLinkKey(row.card.songLink)
    if (key && !row.problem) seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  const included = rows.filter(row => row.include).map(row => row.card)
  const blocked = included.some(card => card.songLink.trim() && !songLinkKey(card.songLink))
  const pageCount = Math.ceil(rows.length / pageSize)

  async function load(file: File) {
    setError('')
    setRows([])
    setPage(0)
    if (file.size > maxCsvBytes) {
      setError(t.csvSize)
      return
    }
    setLoading(true)
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      const data = readCsv(text)
      if (data.length) setRows(data)
      else setError(t.csvEmpty)
    } catch (failure) {
      const reason = failure instanceof Error ? failure.message : ''
      setError(reason === 'header' ? t.csvHeader : reason === 'records' ? t.csvRecords : t.csvUnreadable)
    } finally {
      setLoading(false)
    }
  }

  function update(record: number, patch: Partial<CsvRow>) {
    setRows(current => current.map(row => row.record === record ? { ...row, ...patch } : row))
  }

  function downloadReviewed() {
    const text = writeCsv(included)
    if (new Blob(['\uFEFF', text]).size > maxCsvBytes) {
      setError(t.csvExportSize)
      return
    }
    setError('')
    downloadCsv('flipbeat-reviewed.csv', text)
  }

  return (
    <main className="wrap">
      <button className="back" onClick={close}><ArrowLeft />{t.cancel}</button>
      <section className="panel csv-import">
        <h1>{t.csvImport}</h1>
        <p>{t.csvHelp}</p>
        <div className="item-actions">
          <button onClick={() => downloadCsv('flipbeat-example.csv', example)}><Download />{t.csvExample}</button>
        </div>
        <label>{t.csvFile}
          <input type="file" accept=".csv,text/csv" disabled={loading} onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void load(file)
          }} />
        </label>
        {loading && <p role="status">{t.csvLoading}</p>}
        {error && <p className="issues" role="alert">{error}</p>}
        {rows.length > 0 && <>
          {editions.length > 0 && <label>{t.csvCompare}
            <select value={comparisonId} onChange={event => setComparison(event.target.value)}>
              <option value="">{t.csvNoComparison}</option>
              {editions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>}
          <label>{t.name}<input value={name} onChange={event => setName(event.target.value)} /></label>
          <p className="csv-count" role="status">{t.csvIncluded}: {included.length} / {rows.length}</p>
          <div className="csv-table" tabIndex={0} role="region" aria-label={t.csvPreview}>
            <table>
              <thead><tr>
                <th scope="col">#</th>
                <th scope="col">{t.csvInclude}</th>
                {csvFields.map(field => <th key={field} scope="col">{t[field]}</th>)}
                <th scope="col">{t.csvReview}</th>
              </tr></thead>
              <tbody>{rows.slice(page * pageSize, (page + 1) * pageSize).map(row => {
                const { card } = row
                const review = reviewCard(card)
                const source = songLinkKey(card.songLink)
                return <tr key={row.record}>
                  <th scope="row">{row.record}</th>
                  <td><input type="checkbox" aria-label={`${t.csvInclude} ${row.record}`} checked={row.include} disabled={Boolean(row.problem)}
                    onChange={event => update(row.record, { include: event.target.checked })} /></td>
                  {csvFields.map(field => <td key={field}>
                    <textarea aria-label={`${t[field]} · ${t.csvRow} ${row.record}`} rows={2} value={card[field]} readOnly={Boolean(row.problem)}
                      onChange={event => update(row.record, {
                        card: { ...card, [field]: event.target.value },
                        checkYear: row.checkYear && field !== 'releaseYear',
                      })} />
                  </td>)}
                  <td>
                    {row.problem ? <p>{t[row.problem]}</p> : <>
                      {(seen.get(source) ?? 0) > 1 && <p>{t.csvDuplicate}</p>}
                      {review.draft && <p>{t.draft}</p>}
                      <CardIssues card={card} />
                      {row.checkYear && !review.invalidYear && <p>{t.yearHint}</p>}
                    </>}
                  </td>
                </tr>
              })}</tbody>
            </table>
          </div>
          {pageCount > 1 && <div className="item-actions">
            <button disabled={page === 0} onClick={() => setPage(page - 1)}>{t.csvPrevious}</button>
            <span>{page + 1} / {pageCount}</span>
            <button disabled={page >= pageCount - 1} onClick={() => setPage(page + 1)}>{t.csvNext}</button>
          </div>}
          {blocked && <p className="issues" role="status">{t.csvResolveLinks}</p>}
          <div className="item-actions">
            <button disabled={!included.length || blocked} onClick={downloadReviewed}>
              <Download />{t.csvDownload}
            </button>
            <button className="primary" disabled={!included.length || blocked || !name.trim()} onClick={() =>
              confirm(editionFromCsv(name.trim(), included))
            }>{t.csvSave}</button>
          </div>
        </>}
      </section>
    </main>
  )
}

function editionFromCsv(name: string, cards: Card[]): Edition {
  const targets = new Set(cards.map(card => readSongLink(card.songLink)?.service).filter(service => service !== undefined))
  const edition = newEdition(name, cards.map(card => ({
    ...card,
    songLink: readSongLink(card.songLink)?.url ?? '',
  })))
  return targets.size === 1 ? { ...edition, targets: [...targets] } : edition
}
