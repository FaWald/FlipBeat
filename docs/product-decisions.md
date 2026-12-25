# FlipBeat v1.0 product decisions

These decisions clarify the [technical specification v0.1](FlipBeat_Technische_Spezifikation.txt). See the [glossary](../GLOSSARY.md) for the terms used here.

## Scope

- Start with a free, ad-free product that requires no FlipBeat account. External music services may require a subscription.
- Anyone can create, print and share editions. Printed cards are the primary way to play.
- The group chooses the rules, manages turns and keeps score. FlipBeat Player handles scanning and playback.
- Define the product as a whole, then specify the Player proof of concept as the first development milestone.

## Cards and editions

- Each card represents one recording. Alternative sources must preserve that recording. A live performance, cover or re-recording gets a separate track.
- Suggest the recording's original release year when known. For a 1984 recording remastered in 2020, suggest 1984. Allow the creator to correct the year.
- [Copied cards are independent across editions](adr/0002-keep-editions-independent.md).
- During CSV import, warn if a source appears twice in an edition. Let the creator skip the duplicate or keep a second card.
- Save incomplete cards as drafts. Before printing, identify missing required fields and require the creator to complete or explicitly exclude each draft.

## Playing a card

1. Scan a card. [Supported online sources work without importing the edition](adr/0001-play-printed-cards-without-an-edition-import.md).
2. Wait until the phone has been face down within 25° of horizontal for 300 ms. A face-up phone cannot trigger playback.
3. Begin the countdown (default 2 seconds, adjustable from 1 to 3 seconds). Leaving the valid position cancels the countdown and retains the scan. The next valid flip starts a full countdown after another stability check.
4. As an alternative, the manual start button begins the same cancellable countdown regardless of orientation.
5. Request playback once. Lifting the phone during playback has no effect.
6. After a stop or the end of playback, keep the camera off until someone taps **Next card**. The same card may be scanned again.

Only the printed answer side reveals the solution. Keep titles, artists, years, cover art and revealing links out of the game view, including error messages and the screen after playback. External apps and system screens may still reveal details.

## Playback preferences

- Play the whole track from the beginning by default. Creators can optionally select an excerpt in Studio. Honoring the start position and duration requires a source that supports those controls.
- If the preferred source is known to be unavailable, automatically try the next approved source for the same recording. An unknown playback status is insufficient evidence to start another source.
- The group may confirm opening an external music app. That app can reveal the answer. Opening a link alone does not establish that playback has started.
