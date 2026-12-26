# FlipBeat Studio

Run independently of Player with Node.js 24 and npm:

```sh
cd apps/studio
npm ci
npm run dev
```

Open the localhost URL Vite prints. Name an edition, add a card per recording, and wait for **Saved locally** before closing. Reload to reopen an edition. Studio uses IndexedDB in this browser profile and origin (including the port). Clearing site data or closing a private session can erase editions. Use **Download .flipbeat backup** before switching browsers or clearing data, then **Restore .flipbeat backup** in the library. Existing editions are not overwritten.

Use **Import CSV** to review a UTF-8 track list before saving it. The example download shows the column names; comma and semicolon separators are supported. Add `originalReleaseYear` if `releaseYear` describes a reissue, and `kind` if the list includes non-music entries. You can keep or skip duplicates, save incomplete cards as drafts, and download the reviewed rows without changing any edition.

Use **Print review** to choose target services and check all selected cards before printing. Provide a full Spotify or Apple Music track link; Studio does not resolve short links or contact providers. With two target services, confirm that both links point to the same recording. Excluding a card does not delete it. PDF export is separate.

Version 1 backups are ZIP archives with four uncompressed JSON entries: `manifest.json`, `tracks.json`, `templates/layout.json` and `print/settings.json`. They store preset layout choices, paper and card dimensions, and an optional `assets/logo.png` referenced by the layout. Use a logo you have permission to share, up to 512 × 512 pixels and 256 KB. Backups do not bundle audio, accounts or credentials. Unsupported link text is left out of the archive and flagged for review in the restored draft. Studio accepts up to 4 MB and 10,000 cards per backup.

`npm run build` type-checks and builds `dist/` for static HTTPS hosting. `npm run preview` serves that build locally. Use localhost or HTTPS for secure browser UUIDs.

`npm test` starts its own Vite instance and runs Playwright with synthetic data. On Windows it detects system Edge. Otherwise install Chromium with `npx playwright install chromium` first. Set `STUDIO_TEST_PORT` to change the default 4111 or `STUDIO_BROWSER` to choose a Chromium channel.
