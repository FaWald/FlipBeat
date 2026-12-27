# Implementation status

Reviewed 2026-12-27 against the GitHub tickets and the local `main` branch. This records local implementation and acceptance evidence; GitHub issue states are tracked separately.

## Locally implemented and verified

| Ticket | Local implementation and evidence |
| --- | --- |
| [#2](https://github.com/FaWald/FlipBeat/issues/2) | Spotify-only manual countdown, cancellation, one handoff and explicit rescan. See the [Player widget tests](../apps/player/test/player_test.dart) and [Android fixture and build instructions](../apps/player/README.md#print-and-try-one-turn). The reported Android successes are recorded in the [device trial](android-handoff-trial.md). |
| [#12](https://github.com/FaWald/FlipBeat/issues/12) | Per-edition target services, same-recording confirmation, link validation, blocked incomplete selections and explicit exclusions. [Browser coverage](../apps/studio/tests/printing.spec.ts) includes 20 missing links in a 300-card edition. Short links require replacement with a complete link; no resolver is available. |
| [#13](https://github.com/FaWald/FlipBeat/issues/13) | [Two-face preview](../apps/studio/src/CardPreview.tsx) uses the print settings and artwork, with warnings for drafts and long answers. [Browser tests](../apps/studio/tests/studio.spec.ts) cover accented text, layout and edition-local settings. |
| [#14](https://github.com/FaWald/FlipBeat/issues/14), [#32](https://github.com/FaWald/FlipBeat/issues/32) | [Offline Spotify-link CSV](../apps/studio/README.md) with review, explicit duplicate choices, correction, spreadsheet-safe download, and editable backup and restore. [Browser tests](../apps/studio/tests/csv.spec.ts) cover 300 cards, reopening, and limits of 2 MB and 10,000 rows. |
| [#15](https://github.com/FaWald/FlipBeat/issues/15) | [Browser tests](../apps/studio/tests/studio.spec.ts) confirm cancelling deletion, copying drafts between editions, and persisting independent links and years after reload. |

The local implementation also covers [#3](https://github.com/FaWald/FlipBeat/issues/3), [#4](https://github.com/FaWald/FlipBeat/issues/4), [#5](https://github.com/FaWald/FlipBeat/issues/5), [#6](https://github.com/FaWald/FlipBeat/issues/6) and [#17](https://github.com/FaWald/FlipBeat/issues/17), even though their prerequisites are still open in GitHub. See the Player tests and the [editable backup tests](../apps/studio/tests/backup.spec.ts).

## Open acceptance and dependencies

| Ticket | Remaining evidence or decision |
| --- | --- |
| [#1](https://github.com/FaWald/FlipBeat/issues/1), [#7](https://github.com/FaWald/FlipBeat/issues/7) | The owner reports ten successful Android trials. Device, build, per-service streaks and negative-scenario outcomes still need to be recorded. |
| [#8](https://github.com/FaWald/FlipBeat/issues/8), [#9](https://github.com/FaWald/FlipBeat/issues/9), [#18](https://github.com/FaWald/FlipBeat/issues/18), [#19](https://github.com/FaWald/FlipBeat/issues/19), [#20](https://github.com/FaWald/FlipBeat/issues/20) | V1, duplex export and calibration are implemented. The 300-card digital run passes; the final V1 print, duplex alignment and scan results at actual size remain [unrecorded](studio-printing.md). |
| [#16](https://github.com/FaWald/FlipBeat/issues/16) | Deferred beyond v1.0; live provider import requires separate access and rights clearance. |
| [#22](https://github.com/FaWald/FlipBeat/issues/22) | MIT is approved for the project's code. Final name, target markets, distribution channels and candidate rights review still need an owner decision. See the [rights checklist](release-rights.md). |
| [#24](https://github.com/FaWald/FlipBeat/issues/24), [#26](https://github.com/FaWald/FlipBeat/issues/26) | Haptics and German/English recovery paths are implemented and tested through the Player UI. #24 still needs a person to distinguish the cues on a phone; #26 remains linked to the Android prerequisite tickets in GitHub. |
| [#25](https://github.com/FaWald/FlipBeat/issues/25) | The production build passes the packaged smoke tests under local nginx. Updating from an earlier web build and rolling back at the same origin preserved a saved draft. Checked the local web package for unexpected file types, audio, private-key markers, GitHub-token patterns and known local identity markers; none were found. The final Linux image layers, hosted logs and GitHub Actions run still need a Docker-capable runner. Hosted artifact access needs owner approval. |
| [#27](https://github.com/FaWald/FlipBeat/issues/27) | Debug build and signatures were checked locally. Release signing requires the authorized Android environment and its keys; no signing material is configured here. |
| [#21](https://github.com/FaWald/FlipBeat/issues/21), [#23](https://github.com/FaWald/FlipBeat/issues/23), [#28](https://github.com/FaWald/FlipBeat/issues/28), [#29](https://github.com/FaWald/FlipBeat/issues/29), [#30](https://github.com/FaWald/FlipBeat/issues/30), [#31](https://github.com/FaWald/FlipBeat/issues/31) | Android remains the current priority. macOS/iPhone and TestFlight work is deferred; the cross-platform release still needs the candidate builds, physical results, fresh host walkthroughs and rights decision in the [release evidence](v1-release-evidence.md). |
