import { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { CheckCircle2, HardDrive, ShieldCheck } from 'lucide-react'
import { initialLanguage, LanguageContext, type Language, useText } from './language'
import { Editor } from './Editor'
import { Library } from './Library'
import { CsvImport } from './CsvImport'
import { useLibrary } from './useLibrary'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/space-grotesk'
import './studio.css'

function App() {
  const [language, setLanguage] = useState(initialLanguage)
  useEffect(() => {
    document.documentElement.lang = language
    try {
      localStorage.setItem('flipbeat-language', language)
    } catch { /* Optional preference */ }
  }, [language])
  return (
    <LanguageContext.Provider value={language}>
      <Studio language={language} changeLanguage={setLanguage} />
    </LanguageContext.Provider>
  )
}

function Studio({ language, changeLanguage }: { language: Language; changeLanguage: (lang: Language) => void }) {
  const t = useText()
  const { editions, save, remove, saving, problem, deletingConflict, retry, recover } = useLibrary()
  const [active, setActive] = useState<string>()
  const [importing, setImporting] = useState(false)
  const edition = editions?.find(item => item.id === active)

  return (
    <>
      <header>
        <div className="wrap header-inner">
          <div className="brand"><img src="/mark.svg" alt="" />FlipBeat <span>Studio</span></div>
          {editions && !problem && <span className="save-status" role="status">
            {saving ? t.saving : !editions.length ? <><HardDrive />{t.local}</> : <><CheckCircle2 />{t.saved}</>}
          </span>}
          <div className="languages">
            <button lang="en" aria-label="English" aria-pressed={language === 'en'} onClick={() => changeLanguage('en')}>EN</button>
            <button lang="de" aria-label="Deutsch" aria-pressed={language === 'de'} onClick={() => changeLanguage('de')}>DE</button>
          </div>
        </div>
      </header>
      {problem && <div role="alert" className="wrap error">
        {deletingConflict ? t.deleteConflict : t[problem.type]}
        {problem.type === 'conflict'
          ? <button className="primary" onClick={() => setActive(recover(t.recovered))}>{deletingConflict ? t.restore : t.recover}</button>
          : <button className="primary" onClick={retry}>{t.retry}</button>}
      </div>}
      {!editions && !problem && <p className="wrap" role="status">{t.loading}</p>}
      {editions && (importing
        ? <CsvImport editions={editions} close={() => setImporting(false)}
            confirm={item => { save(item); setActive(item.id); setImporting(false) }} />
        : edition
        ? <Editor key={edition.id} edition={edition} editions={editions} save={save} close={() => setActive(undefined)} />
        : <Library editions={editions} open={item => setActive(item.id)}
            save={save} remove={remove} importCsv={() => setImporting(true)}
            create={item => { save(item); setActive(item.id) }} />)}
      <footer className="wrap">
        <ShieldCheck aria-hidden="true" />
        <div><strong>{t.privacy}</strong> {t.backup}</div>
      </footer>
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
