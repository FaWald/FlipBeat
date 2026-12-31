# FlipBeat Studio

Run independently of Player with Node.js 24 and npm:

```sh
cd apps/studio
npm ci
npm run dev
```

Open the localhost URL Vite prints. Name an edition, add a card per recording, and wait for **Saved locally** before closing. Reload to reopen an edition. Studio uses IndexedDB in this browser profile and origin (including the port). Clearing site data or closing a private session can erase editions. Use **Download .flipbeat backup** before switching browsers or clearing data, then **Restore .flipbeat backup** in the library. Existing editions are not overwritten.

**Import CSV** accepts UTF-8 files with commas or semicolons, up to 2 MB and 10,000 card rows per file.

- **FlipBeat CSV:** Download the example for the required columns: `title`, `artist`, `releaseYear`, and `songLink`. Each complete row needs a full Spotify track URL (`https://open.spotify.com/track/...`). Studio accepts `intl-xx` paths and `si` share parameters and removes them from the saved link. Playlist links, short links and links to other services are unsupported in CSV import. Manual editing supports both Spotify and Apple Music.
- **Exportify track CSV:** Upload one unmodified track CSV from a playlist or Liked Songs. Studio accepts the English headers `Track URI`, `Track Name`, `Artist Name(s)` and `Album Release Date` or their German counterparts `Track-URI`, `Track-Name`, `Künstlername(n)` and `Veröffentlichungsdatum des Albums`. If you have a ZIP, extract it and choose an individual track CSV. Saved-album CSVs are unsupported. Studio converts `spotify:track:…` URIs to Spotify track links and ignores unrelated columns such as user IDs, artwork and audio features. Check the suggested album year (`YYYY` or `YYYY-MM-DD` in the source): the recording may have first been released in a different year. Unknown or invalid dates leave the year blank.

Add `originalReleaseYear` if `releaseYear` describes a reissue; when present, Studio suggests the original year for the card. Optional `kind` can be empty, `track` or `song`; other values appear as unsupported rows. Correct invalid links, confirm or exclude duplicates, and select incomplete rows explicitly to keep them as drafts. Save a new independent edition in CSV order with Spotify selected as the target service, or download the reviewed CSV without changing any saved edition. Studio recognizes its own spreadsheet-safe CSV format when you import it again.

If CSV quoting and escaping would take the reviewed file over 2 MB, Studio downloads a ZIP of numbered CSV parts instead. Unzip and import each part separately; each part has the same header, and their row order follows the reviewed list.

Studio checks link syntax locally. It does not contact Exportify or Spotify, require credentials, or verify catalog availability or permissions. You are responsible for having the rights to use, print and share the data you import. Live Spotify playlist import is not part of v1.0.

Use **Print review** to choose target services and check all selected cards before printing. Provide a full Spotify or Apple Music track link; Studio does not resolve short links or contact providers. With two target services, confirm that both links point to the same recording. Excluding a card does not delete it. Choose paper, card dimensions and binding, then download a two-sided calibration sheet and a combined or individual-page PDF export. See the [printing checklist](../../docs/studio-printing.md).

While editing, Studio shows rejected link text so you can correct it. Only validated links are saved; a rejected link remains flagged after reopening the card.

Complete cards show a [FlipBeat V1 QR](../../docs/card-qr-v1.md) in the preview. A two-service preview also requires confirmation that both links point to the same recording. The PDF encodes only the selected target services and Studio decodes every rendered front before download.

Backups are ZIP archives with four uncompressed JSON entries: `manifest.json`, `tracks.json`, `templates/layout.json` and `print/settings.json`. They store preset layout choices, paper and card dimensions, and an optional `assets/logo.png` referenced by the layout. Use a logo you have permission to share, up to 512 × 512 pixels and 256 KB. Backups do not bundle audio, accounts or credentials. Unsupported link text is left out of the archive and flagged for review in the restored draft. Studio accepts up to 4 MB and 10,000 cards per backup.

Studio restores both backup versions. Backups using **Black and white**, **Manual duplex** or **Separate sheets** are saved as version 2; older Studio releases that support only version 1 cannot restore them. If you need a backup for a rollback, keep your version 2 backup, switch a copy of the edition to **Automatic duplex** and one of the original palettes (**Electric**, **Dusk** or **Paper**), then download a version 1 backup from that copy.

`npm run build` type-checks and builds `dist/` for static HTTPS hosting. `npm run preview` serves that build locally. Use localhost or HTTPS for secure browser UUIDs.

`npm test` starts its own Vite instance and runs Playwright with synthetic data. On Windows it detects system Edge. Otherwise install Chromium with `npx playwright install chromium` first. Set `STUDIO_TEST_PORT` to change the default 4111 or `STUDIO_BROWSER` to choose a Chromium channel.

## Packaged builds

For static hosting without Docker, follow the [recommended ISPConfig setup](../../docs/ispconfig-studio.md) for Apache or nginx.

The [Studio workflow](../../.github/workflows/studio.yml) builds and tests on relevant pull requests and `main` updates. After approving public access to test artifacts, the owner can set the repository Actions variable `ALLOW_PUBLIC_TEST_ARTIFACTS=true`. Successful `main` runs then upload `studio-web-<commit>` (the contents of `dist/`) and `studio-docker-<commit>` (a `docker load`-compatible image archive). The Docker image serves the same web files on port 8080. The web files include FlipBeat's `LICENSE` and the bundled packages' `third-party-notices/`. Check the run's commit and the image label `org.opencontainers.image.revision` before using the artifacts.

To build and verify locally with Node.js 24 and Docker, from `apps/studio`:

```sh
npm ci
npx playwright install chromium
npm test
npm run build
docker build -t flipbeat-studio:local .
docker run --rm -p 127.0.0.1:8080:8080 flipbeat-studio:local
```

In a second terminal, set `STUDIO_TEST_URL=http://127.0.0.1:8080` and run `npm test -- smoke.spec.ts`. The smoke tests reopen a locally saved draft and verify that a PDF export can load its JavaScript worker and license notices from the same origin. They also run against `npm run preview`. On a Windows host where Edge cannot run headless, set `STUDIO_BROWSER=chromium`.

For an approved web deployment, serve the verified static artifact at the root of a dedicated HTTPS origin. Serve `.mjs` as JavaScript so PDF verification can start its worker. For a container deployment, load the verified `studio-image.tar` and run the commit-tagged image behind the HTTPS proxy; the included nginx configuration already sets the type. Keep an earlier complete artifact, including its hashed assets. Roll back by restoring it or selecting the previous image at the same origin, then rerun the packaged smoke test. Keep the hostname and port stable so the same browser can reopen its stored editions. Studio has no server-side account or database configuration.
