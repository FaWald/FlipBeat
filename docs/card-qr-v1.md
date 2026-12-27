# FlipBeat V1 card QR format

Studio and Player share this format for printed cards. The project owner reported successful Android scans using the [draft cards](card-qr-draft.md). V1 keeps that reference grammar and uses a shorter, permanent prefix. The draft report does not establish every outcome in the formal [Android trial](android-handoff-trial.md); the printed V1 PDF still needs a physical check.

```text
FLIPBEAT-V1|S:<Spotify track ID>
FLIPBEAT-V1|A:<Apple storefront>:<Apple song ID>
FLIPBEAT-V1|S:<Spotify track ID>|A:<Apple storefront>:<Apple song ID>
```

Encode exact ASCII. Spotify IDs are 22 case-sensitive ASCII letters or digits. Apple Music uses two lowercase ASCII storefront letters and a song ID of 1–24 ASCII digits. Studio uses the `i` song selector for an album share link, never the album ID. If both references are present, Spotify comes first. Reject duplicate references for a service, unsupported versions, extra delimiters, noncanonical order or trailing characters. Do not encode answer data, full URLs, accounts or credentials.

Player reconstructs `https://open.spotify.com/track/<ID>` or `https://music.apple.com/<storefront>/song/<ID>` locally. Only the approved service may open; a missing service causes no handoff. Player preserves support for validated ordinary track links, `FLIPBEAT-POC`, and `FLIPBEAT-DRAFT-1` test cards. Studio emits V1. Future incompatible encodings must use a different prefix; keep the [V1 fixtures](../shared/card-codes/v1.json) unchanged as compatibility tests across TypeScript and Dart.

Android print-test APK: `0.1.0` build `3`, Player source from `1bf53af`, SHA-256 `9c24dbf1b93ad1864286494819b1431b09087986acd8d05085ffc21e39e84769`. The local debug signature was verified. This is separate from the signed release package in [#27](https://github.com/FaWald/FlipBeat/issues/27).

Run `dart run tool/print_card.dart --v1` in `apps/player` to generate three 65 mm SVG samples independently of Studio. They point to *Cut To The Feeling* by Carly Rae Jepsen. The longest possible V1 payload is 66 bytes; at medium error correction it fits a 37 × 37 QR before the quiet zone. Studio uses at least four clear modules on each side and checks the actual rendered PDF symbols before download. Its 65 mm card allocates a 36.4 mm square to the symbol, including its quiet zone. The on-screen preview and automated decode do not set a printer's reliable minimum; use the [calibration checklist](studio-printing.md) to confirm alignment and scanning.
