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

## Source inventory

This inventory covers the source tree and locked direct dependencies. Reconcile it with the exact artifacts before distribution.

| Material | Evidence at this revision | Required before inclusion |
| --- | --- | --- |
| Fonts | Studio: Fontsource DM Sans Variable and Space Grotesk Variable 6.0.0, SIL OFL 1.1. See `LICENSE` in each locked package. Player uses platform and Flutter fonts. | Include the applicable license texts; verify the fonts actually bundled, PDF embedding and subsetting, and any editable font copies in editions. |
| Graphics, icons and layouts | `apps/studio/public/mark.svg`, Studio preset designs in `CardPreview.tsx` and `studio.css`, Player Android `drawable/flipbeat.xml` and iOS icons derived from that vector, and Flutter-generated iOS shell. | Verify authorship and applicable template notices. Studio accepts an optional creator-supplied logo; check permissions before sharing sample backups. |
| Test cards and examples | The browser CSV template and automated tests use synthetic data. `apps/player/tool/print_card.dart` embeds ordinary song links in printable test QR codes. Specification §§7–8 contain an illustrative payload and a manifest with a personal name. | Verify rights and credits for any published test cards and screenshots. Replace personal details before reusing examples from the specification. |
| Studio dependencies | `apps/studio/package-lock.json`: React, React DOM, Scheduler, QR Code Generator and pdf-lib (MIT), Lucide (ISC), Dexie, PDF.js and jsQR (Apache-2.0), zip.js (BSD-3-Clause), fonts above. The build copies notices for these packages and pdf-lib's bundled dependencies to `third-party-notices/`. The QR generator's [upstream license](https://github.com/kazuhikoarase/qrcode-generator/blob/master/LICENSE) is kept in `apps/studio/tool/notices/` because the npm package omits it. The Dockerfile pins an nginx-unprivileged Alpine image. | Reconcile the bundled packages and notices with the exact web output. Check the base image layers for attribution, notices and source offers. |
| Player dependencies | `apps/player/pubspec.lock`: `material_ui`, `mobile_scanner`, `sensors_plus`, `url_launcher` and `wakelock_plus` use BSD-3-Clause licenses; `qr` is a BSD-licensed tool dependency. Android scanner includes an on-device barcode library. | Review Flutter and Dart runtime notices, plugins, native scanner dependencies and platform-specific redistribution obligations. |
| Audio | Source and fixtures contain no audio; playback is external. | Verify the exact packages and sample exports contain no audio, previews or embedded media. |

- [ ] For every shipped item record path/package, version, author, source, dated license or permission, permitted uses, required notice and its location in each artifact. Remove or replace anything unverified unless permission is documented.

## Provider permissions and release review

- [ ] Recheck the [owner-reported ordinary song link review](product-decisions.md#privacy-and-rights) for Spotify and Apple Music against the actual Player handoff. Playback stays external. This review covers no API access, endorsement or playlist reuse.
- [ ] Verify the candidate follows [#32](https://github.com/FaWald/FlipBeat/issues/32): v1.0 imports a creator-supplied CSV with Spotify track links locally, without provider sign-in, credentials or requests. Creators need rights to the imported data; public access and CSV conversion confer none. Live provider import is outside the v1.0 release requirements. Any future Spotify or Apple Music integration requires separate authorization for access, game use, retention, editing, printing and redistribution; see [the clearance record](playlist-import-clearance.md).
- [ ] At release review, unpack the exact candidates and sample exports. Reconcile contents with the inventory, verify notices and confirm zero audio. Attach commit, artifact IDs or digests, evidence links, reviewer, date, outstanding blockers and the owner's decision to #21. Recheck changed artifacts. External distribution requires separate explicit human authorization.
