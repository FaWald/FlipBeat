# 01: Print centered card faces on separate sheets

**What to build:** In Studio's print settings, let a creator choose **Separate sheets** for a printer that prints on only one side. Export centered scannable and answer faces on different sheets so the creator can cut them out and join each matching pair.

**Blocked by:** None (can start immediately). Builds on the existing print export and paper settings from #18 and #19.

**Status:** ready-for-agent

- [ ] Select the mode in German or English, save it per edition, and restore it after reload and `.flipbeat` backup and restore. Older editions retain their current duplex behavior.
- [ ] Center the complete card grid horizontally and vertically inside the printable area. Honor paper and card dimensions, margins, gaps, bleed and crop marks; report the correct number of sheets and pages.
- [ ] Keep source card order. Matching front and answer faces use the same positions without mirroring. On a partially filled last pair of sheets, unused slots stay empty and the positions are unchanged.
- [ ] Provide actual-size print, cut and join instructions. Preserve readiness checks and decode every front QR in the final PDF before download.
- [ ] Browser tests render a multi-sheet export with an incomplete final pair and check grid centering, identical front/back positions, matching content, and persisted settings.
