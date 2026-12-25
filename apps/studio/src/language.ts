import { createContext, useContext } from 'react'

export type Language = 'en' | 'de'
export const LanguageContext = createContext<Language>('en')

export function initialLanguage(): Language {
  try {
    const saved = localStorage.getItem('flipbeat-language')
    if (saved === 'en' || saved === 'de') return saved
  } catch {
    // Language switching still works when preferences cannot be stored.
  }
  return navigator.language.startsWith('de') ? 'de' : 'en'
}

const en = {
  loading: 'Loading editions…',
  local: 'On this device',
  saving: 'Saving…',
  saved: 'Saved locally',
  backup: 'Keep a backup. Clearing browser data can erase unexported editions.',
  privacy: 'Your work stays in this browser.',
  load: 'Could not load editions. Check browser storage access.',
  save: 'Could not save. Keep this tab open, check storage space and try again.',
  retry: 'Retry',
  conflict: 'This edition changed in another tab. Save your changes separately to keep both versions.',
  recover: 'Save as new edition',
  recovered: 'recovered',
  library: 'Your editions',
  kicker: 'Music card editor',
  first: 'Create your first edition',
  intro: 'Turn your favorite tracks into a set of music cards. Start by naming your edition.',
  name: 'Edition name',
  example: 'e.g. Road Trip Mix',
  create: 'Create edition',
  all: 'All editions',
  cards: 'Cards',
  card: 'Card',
  add: 'Add card',
  empty: 'Add your first recording',
  guidance: 'Use a separate card for each recording. You can finish drafts later.',
  title: 'Title',
  artist: 'Artist',
  releaseYear: 'Release year',
  songLink: 'Song link',
  yearHint: 'Use the original release year, even for remasters.',
  invalidYear: 'Enter four digits for the release year.',
  invalidLink: 'Enter an HTTPS song link.',
  missing: 'Missing',
  untitled: 'Untitled',
  draft: 'Draft',
  drafts: 'Drafts',
  complete: 'Complete',
  answer: 'Answer side',
}

const de: typeof en = {
  loading: 'Editionen werden geladen…',
  local: 'Auf diesem Gerät',
  saving: 'Speichert…',
  saved: 'Lokal gespeichert',
  backup: 'Lege Sicherungskopien an. Beim Löschen der Browserdaten können nicht exportierte Editionen verloren gehen.',
  privacy: 'Deine Arbeit bleibt in diesem Browser.',
  load: 'Laden fehlgeschlagen. Prüfe den Zugriff auf den Browserspeicher.',
  save: 'Speichern fehlgeschlagen. Lass diesen Tab offen, prüfe den Speicherplatz und versuche es erneut.',
  retry: 'Erneut versuchen',
  conflict: 'Diese Edition wurde in einem anderen Tab geändert. Speichere deine Änderungen separat, um beide Versionen zu behalten.',
  recover: 'Als neue Edition speichern',
  recovered: 'wiederhergestellt',
  library: 'Deine Editionen',
  kicker: 'Musikkarten-Editor',
  first: 'Erstelle deine erste Edition',
  intro: 'Mach aus deinen Lieblingstiteln ein Musikkartenset. Gib deiner Edition zuerst einen Namen.',
  name: 'Name der Edition',
  example: 'z. B. Sommermix',
  create: 'Edition erstellen',
  all: 'Alle Editionen',
  cards: 'Karten',
  card: 'Karte',
  add: 'Karte hinzufügen',
  empty: 'Füge deine erste Aufnahme hinzu',
  guidance: 'Verwende für jede Aufnahme eine eigene Karte. Entwürfe kannst du später vervollständigen.',
  title: 'Titel',
  artist: 'Interpret',
  releaseYear: 'Erscheinungsjahr',
  songLink: 'Songlink',
  yearHint: 'Auch bei Remastern zählt das Jahr der Erstveröffentlichung.',
  invalidYear: 'Gib ein vierstelliges Erscheinungsjahr ein.',
  invalidLink: 'Gib einen HTTPS-Songlink ein.',
  missing: 'Fehlt',
  untitled: 'Ohne Titel',
  draft: 'Entwurf',
  drafts: 'Entwürfe',
  complete: 'Vollständig',
  answer: 'Antwortseite',
}

export function useText() {
  return useContext(LanguageContext) === 'de' ? de : en
}
