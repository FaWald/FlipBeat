# 03: Offer an ink-saving black-and-white card palette

**What to build:** Give creators a black-and-white palette for home printing. Keep the card background white and use black for text, outlines and decorative elements to avoid flooding the paper with ink.

**Blocked by:** None (can start immediately). Builds on Studio's existing palettes and print artwork from #13 and #18.

**Status:** ready-for-agent

- [ ] Offer the palette in German and English alongside the existing palettes, including **Paper**. Preview both card faces using the same artwork as the PDF output. The QR remains black on white with a clear quiet zone.
- [ ] Render a black-and-white version of a custom edition logo in the preview and print output. Keep the stored source logo unchanged; switching back to a color palette uses the original.
- [ ] Persist the palette per edition and preserve it in `.flipbeat` backups. Older editions and backups retain their selected colors. The palette works with the existing print mode and either home-printer mode when available.
- [ ] Browser tests check preview and rendered PDF for a white background, black artwork and a readable QR code, and verify that the palette survives backup/restore and the original logo survives switching palettes.
