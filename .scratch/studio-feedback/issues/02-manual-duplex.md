# 02: Print both sides by manually reinserting the sheets

**What to build:** In Studio's print settings, let a creator choose **Manual duplex**. Download one PDF for the scannable faces and one for the answer faces so a home printer without automatic duplex can print both sides of the same physical sheets.

**Blocked by:** None (can start immediately). Builds on the existing duplex and calibration flow in #18 and #19.

**Status:** ready-for-agent

- [ ] Select the mode and binding edge in German or English. Save the settings per edition and restore them after reload and `.flipbeat` backup and restore; existing automatic duplex settings keep their behavior.
- [ ] Center the grid in the printable area. The two PDFs use consistent sheet numbers and order. The selected binding edge determines how answer slots mirror the fronts, including blanks on a partial final sheet. Do not rotate or scale the cards automatically.
- [ ] Supply a marked test sheet for both print passes. Explain how to print at actual size, find the correct reinsertion orientation and verify alignment before printing the whole edition. Do not assume a universal printer feed direction.
- [ ] Preserve print readiness and verify the QR codes in the actual front PDF. Browser tests inspect both PDFs for counts, binding, blank slots and answer pairing, and check the test sheet and restored settings.
