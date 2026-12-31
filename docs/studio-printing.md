# Studio: print and calibrate an edition

## Automatic duplex

1. Open the edition's **Print review**. Choose the services to encode and the cards to print. Complete or exclude drafts and cards missing a target link. Confirm that the links identify the same recording when using two services.
2. Choose A4, A3, Letter or custom paper. The default is A4 with 65 × 65 mm cards, 10 mm margins, a 2 mm gap and long-edge binding. Cards stay upright. Bleed extends the background up to 5 mm outside each trim edge. Crop marks reserve extra space; verify the resulting grid and page count in Print review.
3. Download the **calibration sheet**. Print both sides at **100% / actual size** using the selected paper and duplex binding. Disable fit-to-page, auto-rotation and booklet modes. Measure one card outline, hold the sheet to the light and compare the corresponding A/B labels, outlines and crosshairs. Check the outer marks are inside your printer's printable area. Change the binding or margins and repeat if the sheet is mirrored incorrectly or clipped. If both sides are consistently offset, use the printer's duplex registration adjustment and recheck.
4. Download the combined PDF or ZIP of numbered individual front/back PDF pages. The original selection order is retained. On a partly filled sheet the blank slots are mirrored with the cards. Use the PDF in its given order. Print a representative sheet, cut along the trim dimensions or optional marks, then scan a card in Player and flip it to confirm the matching answer and the actual recording.

Artwork uses the selected colors, layout, font and optional logo. It is rasterized locally at 300 DPI; the QR stays vector. Studio blocks incomplete selections, impossible grids, unreadable or undersized codes and answers that do not fit. Exports are limited to 1,000 cards at a time, with a lower limit for large cards to keep browser memory bounded. Settings live in the edition and round-trip through `.flipbeat` backups. Calibration instructions appear in Print review and on the PDF wherever they fit without covering the alignment geometry.

## Manual duplex

1. Choose **Manual duplex** in **Print mode** and select the binding edge. The grid is centered on both sides, and the answer slots mirror the scannable slots around that edge.
2. Download the **calibration sheet** and print page 1 single-sided at **100% / actual size**, with fit-to-page and automatic rotation turned off. Before printing, mark which side of the sheet faces up in the tray and which edge feeds first. Reinsert that sheet for page 2 and hold it to the light to compare the matching A/B marks, outlines and crosshairs. Try a different reinsertion orientation if needed; the orientation depends on your printer. Measure an outline and check that all marks are inside the printable area.
3. Extract `fronts.pdf` and `backs.pdf` from the ZIP. Print `fronts.pdf` first. Arrange and reinsert the stack using your printer's tested feed orientation and order. Match printed sheet numbers when present. If there is no room to print numbers, use the PDF viewer's page numbers: keep or reorder the stack so `fronts.pdf` page 1 gets `backs.pdf` page 1, page 2 gets page 2, and so on. Scan and flip a sample card before cutting the whole edition.

## Separate sheets

For a single-sided printer, choose **Separate sheets** in **Print mode**. Print the two calibration pages on separate sheets at **100% / actual size**, with duplex and fit-to-page turned off. Measure one outline and compare the matching A/B marks with the two sheets oriented the same way. The full grid is centered on both sheets; each scannable face and its answer use the same position, including on an incomplete last pair.

Print the card PDF or numbered individual pages with the same settings. Keep each consecutive front and answer page together: each pair takes two physical sheets. Cut along the trim dimensions or crop marks, then join the faces from the same position back to back. Scan and flip a sample card to check that both faces match.

## 300-card acceptance (#20)

The accepted input is a creator-supplied Spotify-link CSV ([#32](https://github.com/FaWald/FlipBeat/issues/32)). With the default grid, 300 cards produce 38 sheets and 76 pages. The browser suite imports and backs up a synthetic 300-card edition, restores it in a fresh browser, exports the full PDF and decodes every front. It checks sheet and page counts, placement and mirrored back slots. Synthetic IDs verify the digital workflow; they are not intended to open catalog recordings.

The physical check is pending. Record the Studio revision and browser, printer, paper and settings, measured size and alignment, Android model/OS/Player build, selected service, and the results of scanning representative printed cards with permitted real links. Attach that evidence to [#20](https://github.com/FaWald/FlipBeat/issues/20).
