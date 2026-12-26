# FlipBeat v1.0 rights checklist

**Blocked — keep [#22](https://github.com/FaWald/FlipBeat/issues/22) open.** Review date for the evidence and links below: 2026-12-26. The owner approved the software license only. The public name, markets, bundled materials and final candidate still need review.

## Distribution and name

Planned for [#21](https://github.com/FaWald/FlipBeat/issues/21): free, ad-free Studio (web and Docker) and Player (Android APK/AAB and iOS TestFlight candidate). Include shared `.flipbeat` editions and printable PDFs in the review. German and English are interface languages. Target countries, storefronts and public hosting remain undecided.

An initial web and store search for FlipBeat and variants found two potential conflicts:

- FourM uses **Flip Beat** for a mobile game on [Google Play](https://play.google.com/store/apps/details?id=jp.fourm.flipbeat) and the [App Store](https://apps.apple.com/us/app/flip-beat-ragdoll-shooter/id6736675395).
- The [2015 World Summit Award record](https://wsa-global.org/winner/flipbeats/) identifies **FlipBeats** as a music app by hSenid Software International. Current use is unverified.

These are leads only. Trademark register searches are outstanding.

- [ ] Owner: specify markets and distribution channels, including public access to web builds, images and downloads.
- [ ] Search **FlipBeat**, **Flip Beat**, **FlipBeats**, **FlipBeat Player**, **FlipBeat Studio** and similar spellings and sounds for software, games, printed cards and online services. Check the [WIPO Global Brand Database](https://www.wipo.int/en/web/global-brand-database), each market's national or regional registers, stores, trade names and domains. Log date, query, territory, source, holder, status, goods/services and results, including searches with no matches.
- [ ] Have trademark counsel assess the overlaps in those markets. Record the owner's dated decision to use or change each name, with evidence. Repeat the checks for replacements.

## Software license

- [x] **Owner decision, 2026-12-26:** [MIT](../LICENSE) for FlipBeat's own code, `Copyright (c) 2026 FlipBeat contributors`. The free, ad-free model is a separate product decision.
- [ ] Include the full [MIT notice](https://opensource.org/license/mit) in all copies or substantial portions, including distributed builds.

MIT allows modification, redistribution and sale without requiring publication of changes. The alternative [MPL 2.0, §§3.1–3.4](https://www.mozilla.org/en-US/MPL/2.0/) would require making covered source files, including changes, available under MPL when distributing executables and telling recipients how to obtain them.

The project license does not relicense third-party code or grant rights to trademarks, provider data, music, artwork, fonts or creators' editions. Check each separately.

## Initial inventory

Tracked files at `53a8fc2` contain documentation and repository settings only. No release packages were available. For absent items there are no distribution terms or notices to record at this revision.

| Material | Evidence at this revision | Required before inclusion |
| --- | --- | --- |
| Fonts | No font files | Verify app/web redistribution, PDF embedding and subsetting, and any editable font copies in editions. Include required credits and license text. |
| Graphics, icons and layouts | No image files; the [specification](FlipBeat_Technische_Spezifikation.txt) §8 lists example asset paths | Verify authorship, modification, printing and redistribution of originals. Check logo permissions and attribution separately. |
| Test cards and examples | No card files or sample editions. Specification §§7–8 contain an illustrative payload and manifest with a personal name. | Use synthetic fixtures and original or expressly authorized samples. Replace personal details before reuse. Verify rights and credits for any published test cards, data or screenshots; use permitted links for device tests. |
| Dependencies | No manifests, lockfiles or vendored packages | Compare locked direct and transitive versions with shipped binaries, web bundles, native libraries and Docker layers. Check licenses, compatibility, attribution, notices and source obligations. |
| Audio | None | Bundle no audio, including previews, test clips and embedded media. |

- [ ] For every shipped item record path/package, version, author, source, dated license or permission, permitted uses, required notice and its location in each artifact. Remove or replace anything unverified unless permission is documented.

## Provider permissions and release review

- [ ] Recheck the [owner-reported ordinary song link review](product-decisions.md#privacy-and-rights) for Spotify and Apple Music against the actual Player handoff. Playback stays external. This review covers no API access, endorsement or playlist reuse.
- [ ] Verify the candidate follows [#32](https://github.com/FaWald/FlipBeat/issues/32): v1.0 imports a creator-supplied CSV with Spotify track links locally, without provider sign-in, credentials or requests. Creators need rights to the imported data; public access and CSV conversion confer none. Live provider import is outside the v1.0 release requirements. Any future Spotify or Apple Music integration requires separate authorization for access, game use, retention, editing, printing and redistribution; see [the clearance record](playlist-import-clearance.md).
- [ ] At release review, unpack the exact candidates and sample exports. Reconcile contents with the inventory, verify notices and confirm zero audio. Attach commit, artifact IDs or digests, evidence links, reviewer, date, outstanding blockers and the owner's decision to #21. Recheck changed artifacts. External distribution requires separate explicit human authorization.
