# FlipBeat Studio

Run independently of Player with Node.js 24 and npm:

```sh
cd apps/studio
npm ci
npm run dev
```

Open the localhost URL Vite prints. Name an edition, add a card per recording, and wait for **Saved locally** before closing. Reload to reopen an edition. Studio uses IndexedDB in this browser profile and origin (including the port). Clearing site data or closing a private session can erase editions. Keep your source data separately until portable export is available.

Use **Import CSV** to review a UTF-8 track list before saving it. The example download shows the column names; comma and semicolon separators are supported. Add `originalReleaseYear` if `releaseYear` describes a reissue, and `kind` if the list includes non-music entries. You can keep or skip duplicates, save incomplete cards as drafts, and download the reviewed rows without changing any edition.

`npm run build` type-checks and builds `dist/` for static HTTPS hosting. `npm run preview` serves that build locally. Use localhost or HTTPS for secure browser UUIDs. No music service is contacted; links are editable text. Draft checks cover completeness, four-digit years and basic HTTPS syntax. Service validation and print readiness are separate work.

`npm test` starts its own Vite instance and runs Playwright with synthetic data. On Windows it detects system Edge. Otherwise install Chromium with `npx playwright install chromium` first. Set `STUDIO_TEST_PORT` to change the default 4111 or `STUDIO_BROWSER` to choose a Chromium channel.
