import { useState } from 'react'
import { ArrowLeft, Download } from 'lucide-react'
import { csvFields, maxCsvBytes, readCsv, spotifyCsvLink, writeCsv, type CsvRow } from './csv'
import { CardIssues } from './CardIssues'
import { newEdition, reviewCard, type Edition } from './model'
import { downloadFile } from './download'
import { useText } from './language'

const pageSize = 25
const zipSignatures = [0x504b0304, 0x504b0506, 0x504b0708]
const example = 'title,artist,releaseYear,songLink,kind,originalReleaseYear\n' +
  '"Example, Live","Example Band",2020,https://open.spotify.com/track/0123456789abcdefghijAB,track,1984\n'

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
  const [exporting, setExporting] = useState(false)
  const [name, setName] = useState('')
  const [comparisonId, setComparison] = useState('')
  const [page, setPage] = useState(0)
  const comparison = editions.find(item => item.id === comparisonId)
  const existing = new Set<string>()
  for (const card of comparison?.cards ?? []) {
    for (const url of [card.songLink, card.additionalLink ?? '']) {
      const source = spotifyCsvLink(url)
      if (source) existing.add(source.id)
    }
  }
  const seen = new Map<string, number>()
  const selected = new Map<string, number>()
  const sources = rows.map(row => spotifyCsvLink(row.card.songLink))
  for (const [index, row] of rows.entries()) {
    const source = sources[index]
    if (!source || row.problem) continue
    seen.set(source.id, (seen.get(source.id) ?? 0) + 1)
    if (row.include) selected.set(source.id, (selected.get(source.id) ?? 0) + 1)
  }
  const included = rows.filter(row => row.include)
  const badLinks = rows.some((row, index) => row.include && row.card.songLink.trim() && !sources[index])
  const requiresDuplicateConfirmation = rows.map((row, index) => {
    const id = sources[index]?.id
    return row.include && id !== undefined && (existing.has(id) || (selected.get(id) ?? 0) > 1)
  })
  const duplicatesNeedReview = rows.some((row, index) => requiresDuplicateConfirmation[index] && !row.keepDuplicate)
  const unclosedQuote = rows.some(row => row.problem === 'csvUnclosedQuote')
  const blocked = badLinks || duplicatesNeedReview || unclosedQuote
  const pageCount = Math.ceil(rows.length / pageSize)

  async function load(file: File) {
    setError('')
    setRows([])
    setPage(0)
    if (file.name.toLowerCase().endsWith('.zip')) {
      setError(t.csvZip)
      return
    }
    if (file.size > maxCsvBytes) {
      setError(t.csvSize)
      return
    }
    setLoading(true)
    try {
      const contents = await file.arrayBuffer()
      if (contents.byteLength >= 4 && zipSignatures.includes(new DataView(contents).getUint32(0))) {
        setError(t.csvZip)
        return
      }
      const text = new TextDecoder('utf-8', { fatal: true }).decode(contents)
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

  async function downloadReviewed() {
    setError('')
    setExporting(true)
    try {
      const parts = writeCsv(included)
      if (parts.length === 1) {
        downloadCsv('flipbeat-reviewed.csv', parts[0])
        return
      }
      const { BlobWriter, TextReader, ZipWriter } = await import('@zip.js/zip.js')
      const zip = new ZipWriter(new BlobWriter('application/zip'), { level: 0, useWebWorkers: false })
      for (const [index, part] of parts.entries()) {
        const number = String(index + 1).padStart(2, '0')
        await zip.add(`flipbeat-reviewed-${number}.csv`, new TextReader(`\uFEFF${part}`))
      }
      downloadFile('flipbeat-reviewed.zip', await zip.close())
    } catch {
      setError(t.csvExportSize)
    } finally {
      setExporting(false)
    }
  }

  return (
    <main className="wrap">
      <button className="back" disabled={exporting} onClick={close}><ArrowLeft />{t.cancel}</button>
      <section className="panel csv-import">
        <h1>{t.csvImport}</h1>
        <p>{t.csvHelp}</p>
        <div className="item-actions">
          <button onClick={() => downloadCsv('flipbeat-example.csv', example)}><Download />{t.csvExample}</button>
        </div>
        <label>{t.csvFile}
          <input type="file" accept=".csv,text/csv" disabled={loading || exporting} onChange={event => {
            const file = event.currentTarget.files?.[0]
            event.currentTarget.value = ''
            if (file) void load(file)
          }} />
        </label>
        {loading && <p role="status">{t.csvLoading}</p>}
        {error && <p className="issues" role="alert">{error}</p>}
        {rows.length > 0 && <>
          {editions.length > 0 && <label>{t.csvCompare}
            <select value={comparisonId} onChange={event => {
              setComparison(event.target.value)
              setRows(current => current.map(row => ({ ...row, keepDuplicate: false })))
            }}>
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
              <tbody>{rows.slice(page * pageSize, (page + 1) * pageSize).map((row, index) => {
                const { card } = row
                const source = sources[page * pageSize + index]
                const needsLinkReview = Boolean(card.songLink.trim()) && !source
                const reviewedCard = { ...card, needsLinkReview }
                const review = reviewCard(reviewedCard)
                const duplicate = source && (existing.has(source.id) || (seen.get(source.id) ?? 0) > 1)
                const canKeep = requiresDuplicateConfirmation[page * pageSize + index]
                return <tr key={row.record}>
                  <th scope="row">{row.record}</th>
                  <td><input type="checkbox" aria-label={`${t.csvInclude} ${row.record}`} checked={row.include} disabled={Boolean(row.problem)}
                    onChange={event => update(row.record, { include: event.target.checked, keepDuplicate: false })} /></td>
                  {csvFields.map(field => <td key={field}>
                    <textarea aria-label={`${t[field]} · ${t.csvRow} ${row.record}`} rows={2} value={card[field]} readOnly={Boolean(row.problem)}
                      onChange={event => update(row.record, {
                        card: { ...card, [field]: event.target.value },
                        checkYear: field === 'releaseYear' ? undefined : row.checkYear,
                        keepDuplicate: field !== 'songLink' && row.keepDuplicate,
                      })}
                      onBlur={() => {
                        if (field === 'songLink' && source && source.url !== card.songLink) {
                          update(row.record, { card: { ...card, songLink: source.url } })
                        }
                      }} />
                  </td>)}
                  <td>
                    {row.problem ? <p>{row.problem === 'csvUnclosedQuote' ? t.csvMalformed : t[row.problem]}</p> : <>
                      {duplicate && <p>{t.csvDuplicate}</p>}
                      {canKeep && <label><input type="checkbox" checked={Boolean(row.keepDuplicate)}
                        onChange={event => update(row.record, { keepDuplicate: event.target.checked })} />{t.csvKeepDuplicate}</label>}
                      {review.draft && <p>{t.draft}</p>}
                      <CardIssues card={reviewedCard} invalidLinkMessage={t.csvInvalidLink} />
                      {row.checkYear && !review.invalidYear && <p>{row.checkYear === 'album' ? t.csvAlbumYearHint : t.yearHint}</p>}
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
          {badLinks && <p className="issues" role="status">{t.csvResolveLinks}</p>}
          {duplicatesNeedReview && <p className="issues" role="status">{t.csvResolveDuplicates}</p>}
          {unclosedQuote && <p className="issues" role="alert">{t.csvUnclosedQuote}</p>}
          <div className="item-actions">
            <button disabled={!included.length || blocked || exporting} onClick={() => void downloadReviewed()}>
              <Download />{t.csvDownload}
            </button>
            <button className="primary" disabled={!included.length || blocked || exporting || !name.trim()} onClick={() =>
              confirm({
                ...newEdition(name.trim(), included.map(({ card }) => ({
                  ...card,
                  songLink: spotifyCsvLink(card.songLink)?.url ?? '',
                }))),
                targets: ['spotify'],
              })
            }>{t.csvSave}</button>
          </div>
        </>}
      </section>
    </main>
  )
}
