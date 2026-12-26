import { useState } from 'react'
import { Download } from 'lucide-react'
import { BackupError, makeBackup, restoreBackup } from './backup'
import { downloadFile } from './download'
import { useText } from './language'
import type { Edition } from './model'

export function BackupDownload({ edition }: { edition: Edition }) {
  const t = useText()
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<'backupSize' | 'backupSave'>()

  async function save() {
    setWorking(true)
    setProblem(undefined)
    try {
      const archive = await makeBackup(edition)
      const name = edition.name.replace(/[^-\p{L}\d_]+/gu, '-').slice(0, 80).replace(/^-|-$/g, '')
      downloadFile(`${name || 'edition'}.flipbeat`, archive)
    } catch (error) {
      setProblem(error instanceof BackupError && error.reason === 'backupSize' ? 'backupSize' : 'backupSave')
    } finally {
      setWorking(false)
    }
  }

  return <>
    <button disabled={working} onClick={() => void save()}><Download />{t.backupDownload}</button>
    {problem && <p className="issues" role="alert">{t[problem]}</p>}
  </>
}

export function BackupRestore({ restore }: { restore: (edition: Edition) => void }) {
  const t = useText()
  const [working, setWorking] = useState(false)
  const [problem, setProblem] = useState<BackupError['reason']>()

  async function load(file: File) {
    setWorking(true)
    setProblem(undefined)
    try {
      restore(await restoreBackup(file))
    } catch (error) {
      setProblem(error instanceof BackupError ? error.reason : 'backupInvalid')
    } finally {
      setWorking(false)
    }
  }

  return <section className="backup-restore">
    <label>{t.backupRestore}
      <input type="file" accept=".flipbeat,application/zip" disabled={working} onChange={event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (file) void load(file)
      }} />
    </label>
    {working && <p role="status">{t.backupReading}</p>}
    {problem && <p className="issues" role="alert">{t[problem]}</p>}
  </section>
}
