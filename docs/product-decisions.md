# FlipBeat v1.0 product decisions

These decisions refine the [technical specification v0.1](FlipBeat_Technische_Spezifikation.txt) and take precedence where the two differ. See the [glossary](../GLOSSARY.md) for the terms used here.

## Scope

- Start with a free, ad-free product that requires no FlipBeat account. External music services may require a subscription.
- Anyone can create, print and share editions. Printed cards are the primary way to play.
- The group chooses the rules, manages turns and keeps score. FlipBeat Player scans cards and opens song links.
- Define the product as a whole, then specify the Player proof of concept as the first development milestone.

## Cards and editions

- Each card represents one recording. Alternative sources must preserve that recording. A live performance, cover or re-recording gets a separate track.
- Suggest the recording's original release year when known. For a 1984 recording remastered in 2020, suggest 1984. Allow the creator to correct the year.
- [Copied cards are independent across editions](adr/0002-keep-editions-independent.md).
- During CSV import, warn if a source appears twice in an edition. Let the creator skip the duplicate or keep a second card.
- Save incomplete cards as drafts. Before printing, identify missing required fields and require the creator to complete or explicitly exclude each draft.

## Playing a card

Start a game session with **Start game** and approve exactly one service. **End game** or a fresh launch clears the approval but keeps the service preference. Switching to the music app or browser and back preserves the session.

1. Scan a card. [Supported online sources work without importing the edition](adr/0001-play-printed-cards-without-an-edition-import.md).
2. Wait until the phone has been face down within 25° of horizontal for 300 ms. A face-up phone cannot trigger a countdown automatically.
3. Begin the countdown (default 2 seconds, adjustable from 1 to 3 seconds). Leaving the valid position cancels the countdown and retains the scan. The next valid flip starts a full countdown after another stability check.
4. As an alternative, the manual start button begins the same cancellable countdown regardless of orientation.
5. Open the selected song link once. Lifting the phone afterwards has no effect in FlipBeat.
6. The group controls playback and stops the music in the external app or browser, then returns manually. Keep the camera off until someone taps **Next card**. The same card may be scanned again.

Only the printed answer side reveals the solution. Keep titles, artists, years, cover art and revealing links out of the game view, including error messages and the screen after playback. External apps and system screens may still reveal details.

## Playback preferences

- For v1.0, support two permitted music services tested on real devices via [song link handoff](adr/0003-distinguish-song-link-handoff-from-playback.md). This revises the automatic playback and stop requirements in APP-006 and APP-008 and the two-provider release criterion in section 13.
- Defer direct audio playback and timed excerpts. For future sources with playback controls, default to the full track and let creators select an excerpt in Studio.
- Skip a card that lacks a link for the selected service. Never switch services automatically or request another service mid-game. This supersedes the fallback proposal in APP-011.
- Studio can store a song link per service on the same card. The group chooses its preferred service in Player and approves opening it once per game before flipping the phone. Unknown destinations never open automatically.
- [Opening the correct song is sufficient](adr/0003-distinguish-song-link-handoff-from-playback.md) in either the service's app or the browser. The external destination can reveal the answer and may require a tap on Play.

## Scanned links

- [Embed the references for each service in the card](adr/0004-embed-service-references-in-cards.md). Player also accepts a single supported HTTPS song link; only that service is available for this card.
- Only open recognized single-track links on supported domains. Reject unknown sites, unresolved short links, album-only links and playlists without revealing the answer.
- With the creator's confirmation, Studio may resolve short links and store only a validated final song link. Player never follows an unverified redirect from a scanned code.

## Studio and printing

- Support manual entry, CSV import and complete edition import. The playlist import goal is described below. Defer standalone JSON track lists and general catalog search.
- Offer preset layouts with color and font choices for v1.0. Defer the freeform designer described in section 4.3. Keep title, artist, year and cover fields off the scannable side. Creators review any custom text and artwork for spoilers.
- Choose at least one target service per edition. Require a valid song link for every target service on every card selected for printing. If only 280 of 300 selected cards have a link for a target service, block the export and identify the missing links.
- Start with 65 × 65 mm cards on A4 and allow size changes. Check every rendered QR code and the sheet layout before export. Block unreadable codes and impossible layouts. Offer a duplex test sheet with alignment marks to check physical output.
- Export a printable PDF or an independently editable `.flipbeat` copy with card data, layout settings, redistributable design assets and print settings. Music stays linked.

### Playlist to edition

For v1.0, creators must be able to paste a **Spotify playlist link** into Studio without signing in. Apple Music is the next desired source and is optional for v1.0. Support the creator's own and other people's publicly accessible playlists where permitted. Exclude private lists requiring user authorization. Player continues to reject playlist links.

1. **Collect the rows.** For a supported and authorized source, read the playlist in its original order. Alternatively, accept a creator-provided CSV with data the creator may use. Both paths lead to the same editable preview.
2. **Preview the cards.** Prepare one card per music track with title, artist, release year and song link. Set the source service as the initial target service. No cross-service matching is required.
3. **Review exceptions.** Flag duplicates and uncertain years, list podcasts and other unsupported entries with reasons, and keep incomplete cards as drafts. Let the creator review exceptions before proceeding. Never silently drop a row.
4. **Save the edition.** The proposed CSV intermediate is optional: allow saving the reviewed table as CSV or continuing directly to an editable `.flipbeat` snapshot, including drafts. Later playlist changes leave this edition untouched.
5. **Print.** Apply the same draft, target-service coverage, layout and QR checks as for manually created cards.

**Release dependency:** Verify access without user sign-in and permission to use, retain, print and redistribute the data before enabling any service import. A public link or a CSV conversion does not grant these rights. The [Spotify Developer Policy, section III](https://developer.spotify.com/policy) restricts games, and the [Spotify Developer Terms, section IV](https://developer.spotify.com/terms) restrict storage and compilation of content. [Apple's Developer Program License Agreement, section 3.3.6 D](https://developer.apple.com/support/terms/apple-developer-program-license-agreement/) limits MusicKit data use. Studio acceptance and v1.0 remain blocked until a permitted Spotify playlist link works end to end without user sign-in. A CSV-only workflow cannot satisfy this requirement.

See the [playlist import clearance review](playlist-import-clearance.md) for the provider decisions and evidence required to enable import.

## Architecture

- Evaluate Flutter and Dart for the cross-platform Player in the Android proof of concept. Verify iOS before v1.0. Build Studio with React, TypeScript and Vite. Keep the two apps independently buildable in this repository, with shared format definitions and test cases.
- [Save editions locally in the browser](adr/0005-store-editions-in-the-browser.md) and remind creators to export backups.
- [Keep FlipBeat V1 cards readable](adr/0004-embed-service-references-in-cards.md) across app updates. Verify physical scan reliability before publishing the format.

## Privacy and rights

- Before the first game, warn that the music app, browser or lock screen may reveal the answer. Someone deliberately looking up a track identifier can also discover it.
- Use the camera only for scanning and motion sensors only while monitoring the flip and its countdown. Keep no camera images or scan history. Do not track users.
- The project owner reports having checked ordinary song links for the intended app handoff. This decision covers ordinary links only. It makes no claim of provider endorsement or permission to import playlists or integrate playback APIs.
- Use original or expressly authorized sample material and no bundled audio. Use synthetic data for automated tests and permitted links for device tests. Creators are responsible for rights to their own assets.
- The owner chose [MIT](../LICENSE) for FlipBeat's own code independently of the free product offering. See the [release rights checklist](release-rights.md) for scope and outstanding decisions.

## Milestones and acceptance

1. **Android Player proof of concept.** Use a real Android phone, a Spotify song link, an Apple Music song link and a test card containing both references. Use temporary test cards while the final QR encoding remains open. Test scanning, flipping, countdown, handoff and returning for the next card. Studio and direct playback control are out of scope.
2. **QR format.** Finalize the versioned representation and common test cases before publishing printable cards.
3. **Studio.** Build the shared table preview and edition workflow through print export. Verify direct Spotify playlist import through review, editable edition export and print. Also exercise the full workflow with a 300-card edition.
4. **Player and release.** Complete Player, test the full workflow with a 300-card edition and verify both services on real Android and iPhone hardware. The iPhone check is mandatory for v1.0, outside the Android proof of concept.

For each service on the Android test phone, require ten consecutive valid scans with exactly one handoff to the correct track per scan and flip. Check the destination on the device; a successful URL dispatch alone is insufficient. Verify no automatic handoff when face up, when lifted during countdown, or when scanning an invalid link or a card without the selected service. Confirm the next valid flip after cancellation starts a fresh countdown and cannot trigger a duplicate handoff.
