import { useState } from 'react'
import { useText } from './language'
import type { PrintSettings } from './model'
import { printDimensionRanges, validPrintDimension, type PrintDimension } from './printDimensions'
import { printOutput } from './printLayout'

const papers = { a4: [210, 297], a3: [297, 420], letter: [215.9, 279.4] } as const
const dimensions = ['cardWidthMm', 'cardHeightMm', 'marginMm', 'gapMm', 'bleedMm'] as const
const printModes = ['automaticDuplex', 'manualDuplex', 'separateSheets'] as const

export function PrintOptions({ settings, save, disabled }: {
  settings: PrintSettings; save: (settings: PrintSettings) => void; disabled: boolean
}) {
  const t = useText()
  const [custom, setCustom] = useState(false)
  const preset = (custom ? 'custom' : Object.entries(papers).find(([, [width, height]]) =>
    settings.paperWidthMm === width && settings.paperHeightMm === height)?.[0]) ?? 'custom'
  function dimension(field: PrintDimension) {
    const [min, max] = printDimensionRanges[field]
    return <label key={field}>{t[field]}
      <input type="number" min={min} max={max} step="any" defaultValue={settings[field]}
        key={`${field}-${settings[field]}`}
        onBlur={event => {
          const value = event.currentTarget.valueAsNumber
          if (validPrintDimension(field, value)) {
            if (field === 'paperWidthMm' || field === 'paperHeightMm') setCustom(true)
            if (value !== settings[field]) save({ ...settings, [field]: value })
          } else event.currentTarget.value = String(settings[field])
        }} />
    </label>
  }
  return <fieldset disabled={disabled} className="print-options">
    <legend>{t.printSettings}</legend>
    <label>{t.printMode}<select value={settings.mode ?? 'automaticDuplex'} onChange={event => save({
      ...settings, mode: printModes.find(mode => mode === event.target.value),
    })}>
      {printModes.map(mode => <option key={mode} value={mode}>{t[mode]}</option>)}
    </select></label>
    <label>{t.paperPreset}<select value={preset} onChange={event => {
      const key = event.target.value
      setCustom(key === 'custom')
      if (key in papers) {
        const [paperWidthMm, paperHeightMm] = papers[key as keyof typeof papers]
        save({ ...settings, paperWidthMm, paperHeightMm })
      }
    }}>
      <option value="a4">A4</option><option value="a3">A3</option><option value="letter">Letter</option>
      <option value="custom">{t.customPaper}</option>
    </select></label>
    {dimension('paperWidthMm')}
    {dimension('paperHeightMm')}
    {dimensions.map(dimension)}
    {settings.mode !== 'separateSheets' && <label>{t.binding}<select value={settings.binding} onChange={event => save({
      ...settings, binding: event.target.value === 'shortEdge' ? 'shortEdge' : 'longEdge',
    })}>
      <option value="longEdge">{t.longEdge}</option><option value="shortEdge">{t.shortEdge}</option>
    </select></label>}
    {printOutput(settings) !== 'manualDuplex' && <label>{t.printOutput}<select value={settings.output} onChange={event => save({
      ...settings, output: event.target.value === 'individual' ? 'individual' : 'combined',
    })}>
      <option value="combined">{t.combinedPdf}</option><option value="individual">{t.individualPdfs}</option>
    </select></label>}
    <label className="check-option"><input type="checkbox" checked={settings.cropMarks}
      onChange={event => save({ ...settings, cropMarks: event.target.checked })} />{t.cropMarks}</label>
  </fieldset>
}
