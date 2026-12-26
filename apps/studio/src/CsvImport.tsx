import { useState } from 'react'
import { ArrowLeft, Download } from 'lucide-react'
import { csvFields, readCsv, songLinkKey, writeCsv, type CsvRow } from './csv'
import { newEdition, reviewCard, type Card, type Edition } from './model'
import { useText } from './language'

const pageSize = 25
const example = 'title,artist,releaseYear,songLink,kind,originalReleaseYear\n"Example, Live","Example Band",2020,,track,1984\n'

function downloadCsv(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', text], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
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
  const [targetId, setTarget] = useState('')
  const [page, setPage] = useState(0)
  const target = editions.find(item => item.id === targetId)
  const seen = new Map<string, number>()
  for (const card of target?.cards ?? []) {
    const key = songLinkKey(card.songLink)
    if (key) seen.set(key, 1)
  }
  for (const row of rows) {
    const key = songLinkKey(row.card.songLink)
    if (key && !row.problem) seen.set(key, (seen.get(key) ?? 0) + 1)
  }
  const included = rows.filter(row => row.include).map(row => row.card)
  const pageCount = Math.ceil(rows.length / pageSize)

  async function load(file: File) {
    setError('')
    setRows([])
    setPage(0)
    if (file.size > 2 * 1024 * 1024) {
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
      setError(reason === 'header' ? t.csvHeader : /^\d+$/.test(reason)
        ? `${t.csvSyntax}: ${reason}` : t.csvUnreadable)
    } finally {
      setLoading(false)
    }
  }

  function update(record: number, patch: Partial<CsvRow>) {
    setRows(current => current.map(row => row.record === record ? { ...row, ...patch } : row))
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
          <label>{t.csvTarget}
            <select value={targetId} onChange={event => setTarget(event.target.value)}>
              <option value="">{t.csvNewEdition}</option>
              {editions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          {!target && <label>{t.name}<input value={name} onChange={event => setName(event.target.value)} /></label>}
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
                return <tr key={row.record}>
                  <th scope="row">{row.record}</th>
                  <td><input type="checkbox" aria-label={t.csvInclude} checked={row.include} disabled={Boolean(row.problem)}
                    onChange={event => update(row.record, { include: event.target.checked })} /></td>
                  {csvFields.map(field => <td key={field}>
                    <textarea aria-label={t[field]} rows={2} value={card[field]} readOnly={Boolean(row.problem)}
                      onChange={event => update(row.record, {
                        card: { ...card, [field]: event.target.value },
                        checkYear: row.checkYear && field !== 'releaseYear',
                      })} />
                  </td>)}
                  <td>
                    {row.problem ? <p>{t[row.problem]}</p> : <>
                      {(seen.get(songLinkKey(card.songLink)) ?? 0) > 1 && <p>{t.csvDuplicate}</p>}
                      {review.draft && <p>{t.draft}</p>}
                      {review.missing.length > 0 && <p>{t.missing}: {review.missing.map(field => t[field]).join(', ')}</p>}
                      {review.invalidYear && <p>{t.invalidYear}</p>}
                      {row.checkYear && !review.invalidYear && <p>{t.yearHint}</p>}
                      {review.invalidLink && <p>{t.invalidLink}</p>}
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
          <div className="item-actions">
            <button disabled={!included.length} onClick={() => downloadCsv('flipbeat-reviewed.csv', writeCsv(included))}>
              <Download />{t.csvDownload}
            </button>
            <button className="primary" disabled={!included.length || (!target && !name.trim())} onClick={() =>
              confirm(target ? { ...target, cards: [...target.cards, ...included] } : newEdition(name.trim(), included))
            }>{t.csvSave}</button>
          </div>
        </>}
      </section>
    </main>
  )
}
