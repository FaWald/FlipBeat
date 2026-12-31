# 04: Import Exportify track CSVs directly in Studio

**What to build:** Let creators upload an unmodified Exportify track CSV through Studio's existing **Import CSV** action. Detect German and English headers and use the same review, draft, duplicate and edition-save flow as for a FlipBeat CSV.

**Blocked by:** None (can start immediately). Reuses the existing offline review from #14 and #32. Does not depend on deferred live provider import #16.

**Status:** implemented

- [x] Recognize a single UTF-8 track CSV from a playlist or Liked Songs when it has supported headers. Accept German `Track-URI`, `Track-Name`, `Künstlername(n)`, `Veröffentlichungsdatum des Albums` and English `Track URI`, `Track Name`, `Artist Name(s)`, `Album Release Date`. Preserve row order, quoted separators, Unicode and artist lists. Reject saved-album CSVs and ZIPs with instructions to choose or extract an individual track CSV.
- [x] Convert valid `spotify:track:…` URIs to canonical Spotify track URLs offline. Show blank or unsupported references and incomplete data in the review. Suggest the year from an album date in `YYYY` or `YYYY-MM-DD` form and flag it for confirmation or correction because the album year may differ from the recording's original year. Unknown or invalid years stay blank for review.
- [x] Flag duplicate sources inside the import and against an existing edition. Let creators correct, keep or exclude rows and save an independent edition with Spotify selected. The reviewed download uses the existing FlipBeat format and remains re-importable. Existing FlipBeat CSV behavior and upload limits continue to apply.
- [x] Ignore unrelated data such as user IDs, artwork and audio features. Do not fetch any links or call Exportify or Spotify. Document accepted files and the creator's responsibility to have rights to use the imported data.
- [x] Browser tests use synthetic German and English files with year-only and full dates, multiple artists, a duplicate, and an unsupported reference. Verify review, corrected saving and round-trip export without network requests.

## Resolution

Implemented in `55c7981`, with review fixes in `0539687`. The 40-test Studio Chromium suite passed on the review-fix tree. `csv.spec.ts` covered German and English files, year suggestions and corrections, duplicates, unsupported references, rejected album and ZIP uploads, and a reviewed CSV round-trip without external network requests.
