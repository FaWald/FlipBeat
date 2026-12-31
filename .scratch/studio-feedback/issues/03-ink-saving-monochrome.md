# 03: Offer an ink-saving black-and-white card palette

**What to build:** Give creators a black-and-white palette for home printing. Keep the card background white and use black for text, outlines and decorative elements to avoid flooding the paper with ink.

**Blocked by:** None (can start immediately). Builds on Studio's existing palettes and print artwork from #13 and #18.

**Status:** implemented

- [x] Offer the palette in German and English alongside the existing palettes, including **Paper**. Preview both card faces using the same artwork as the PDF output. The QR remains black on white with a clear quiet zone.
- [x] Render a black-and-white version of a custom edition logo in the preview and print output. Keep the stored source logo unchanged; switching back to a color palette uses the original.
- [x] Persist the palette per edition and preserve it in `.flipbeat` backups. Older editions and backups retain their selected colors. The palette works with the existing print mode and either home-printer mode when available.
- [x] Browser tests check preview and rendered PDF for a white background, black artwork and a readable QR code, and verify that the palette survives backup/restore and the original logo survives switching palettes.

## Resolution

Implemented in `2a1110b`, with review fixes in `0539687`. The 40-test Studio Chromium suite and all five Firefox tests in `monochrome.spec.ts` passed on the review-fix tree, covering preview and PDF artwork, QR readability, and backup restore with the original logo intact. An independent packaged Firefox smoke test also passed: a white transparent logo remained visible in the PDF, and answer glyphs rendered without color. No physical printing was tested.
