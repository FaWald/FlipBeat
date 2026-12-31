# 02: Print both sides by manually reinserting the sheets

**What to build:** In Studio's print settings, let a creator choose **Manual duplex**. Download one PDF for the scannable faces and one for the answer faces so a home printer without automatic duplex can print both sides of the same physical sheets.

**Blocked by:** None (can start immediately). Builds on the existing duplex and calibration flow in #18 and #19.

**Status:** implemented

- [x] Select the mode and binding edge in German or English. Save the settings per edition and restore them after reload and `.flipbeat` backup and restore; existing automatic duplex settings keep their behavior.
- [x] Center the grid in the printable area. The two PDFs use consistent sheet numbers and order. The selected binding edge determines how answer slots mirror the fronts, including blanks on a partial final sheet. Do not rotate or scale the cards automatically.
- [x] Supply a marked test sheet for both print passes. Explain how to print at actual size, find the correct reinsertion orientation and verify alignment before printing the whole edition. Do not assume a universal printer feed direction.
- [x] Preserve print readiness and verify the QR codes in the actual front PDF. Browser tests inspect both PDFs for counts, binding, blank slots and answer pairing, and check the test sheet and restored settings.

## Resolution

Implemented in `d4e5453`, with review fixes in `0539687`. The 40-test Studio Chromium suite passed on the review-fix tree. `manualDuplex.spec.ts` inspected both PDFs for page order, centering, both binding edges, answer pairing, blank slots, and front QR codes, and checked the calibration PDF and restored settings. No physical printing or printer reinsertion was tested.
