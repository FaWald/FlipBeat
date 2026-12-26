# Draft QR format for the Android print trial (#8)

**Status:** The owner reports that the new draft QR cards worked on Android without problems. The device, services tested, print dimensions and mismatch and return outcomes were not reported separately. Keep the `FLIPBEAT-DRAFT-1` marker until those details and the [proof-of-concept trial evidence](android-handoff-trial.md) are recorded. This is an unpublished candidate for FlipBeat V1.

## Payload

Encode the exact ASCII text below. Pipe (`|`) separates the header from references; colon (`:`) separates a service from its identifiers. Include one or two references. When both are present, Spotify comes first.

```text
FLIPBEAT-DRAFT-1|S:<Spotify track ID>
FLIPBEAT-DRAFT-1|A:<Apple storefront>:<Apple song ID>
FLIPBEAT-DRAFT-1|S:<Spotify track ID>|A:<Apple storefront>:<Apple song ID>
```

- `S`: exactly 22 case-sensitive ASCII letters or digits. Player builds `https://open.spotify.com/track/<ID>`.
- `A`: two lowercase ASCII storefront letters and a song ID of 1–24 ASCII digits. Player builds `https://music.apple.com/<storefront>/song/<ID>`. For an Apple Music album share link containing `i`, Studio takes the song ID from `i`, not the album ID. The storefront is catalog routing data; there is no account data or title slug.
- Reject the complete payload for unknown prefixes or services, repeated services, wrong order, invalid identifiers, extra separators or trailing whitespace. If the selected service is absent, skip the card without opening a destination. Player still accepts ordinary validated track links and the earlier `FLIPBEAT-POC` fixture.
- No answer text, artwork, raw URLs, account references or credentials are encoded. Player reconstructs the destination locally and passes it to the external app or browser. The service is responsible for any redirect and playback. Offline validation cannot establish catalog availability or prove that two links represent the same recording.

The [shared fixtures](../shared/card-codes/draft-v1.json) check the TypeScript format and the Flutter Player UI against the same payloads and expected destinations. Studio previews a draft QR for complete cards and requires recording confirmation to preview a card with both services. A future published V1 should have its own prefix and retain its fixtures as compatibility tests. A subsequent incompatible version must use a different prefix.

## Print and scan on Android

From `apps/player`, run `dart run tool/print_card.dart --draft`. Print `draft-spotify-card.svg`, `draft-apple-music-card.svg` and `draft-shared-card.svg` at **100% / actual size**. The playable face only identifies the draft and shows the QR. The tester should expect **“Cut To The Feeling” by Carly Rae Jepsen** on either service. The Apple Music identifier-only URL for this sample redirected to the specific song page in browser checks for `us`, `at` and `de`; that does not verify app routing on Android.

The 65 mm SVGs use medium error correction. The single-service samples have 29 × 29 QR modules (~1.59 mm each); the shared sample has 33 × 33 (~1.44 mm each). Module widths account for the six-module margin around the symbol. The draft label is outside the required four-module quiet zone. The longest possible payload is 71 ASCII bytes and produces a 37 × 37 symbol at this correction level. The Studio preview uses a smaller symbol within the card; its screen size does not establish a minimum reliable print size.

Record device, OS, APK build, service, card, physical size, app or browser, scan attempts and actual recording. Run both single-service cards in matching games and scan the same shared card once in each service session. Check the return to Player and a mismatched card with no handoff. Compare full-size scans with a smaller print before choosing the symbol size for the PDF. Only observed physical outcomes count towards finalizing #8.

| Android session | Printed card | Size / attempts | Destination and return |
| --- | --- | --- | --- |
| Spotify | Spotify-only, then shared | Pending | Pending |
| Apple Music | Apple Music-only, then shared | Pending | Pending |
| Either | Other-service-only card | Pending | Should show no link and open nothing |
