# Android printed-card handoff trial (#7)

**Status:** The project owner reports 10 successful Android trials. The phone, OS, build, services, QR cards used and negative-scenario outcomes were not specified. The 10 successes are recorded without assigning them to either service's required streak. Formal acceptance of #7 is pending.

## Setup

- Record date, tester, phone model, Android version, Player version and commit, APK digest, print scale and the actual Spotify and Apple Music app or browser routes.
- Print the two ordinary track cards and the shared proof-of-concept card at 100% using the [Player instructions](../apps/player/README.md#print-and-try-one-turn). Keep the expected recordings apart from the playable faces. Also print or display a playlist or an arbitrary HTTPS URL as an invalid-code example. Run `flutter test` on the candidate revision and record the results.

## Successful trials

Start a separate game for each service. For each service, alternate its single-service card and the shared card. Scan and flip without using manual start. Observe the actual destination, confirm it is the intended recording and that it opens once, return to Player, verify approval persists and the camera is off, then explicitly choose **Next card**. Record each outcome and whether a tap on Play was needed. A wrong recording, landing page, missing dispatch or duplicate resets the streak for that service.

| Service | Trial numbers and cards | Route | Consecutive passes | Failure references |
| --- | --- | --- | --- | --- |
| Spotify | 1–10, Spotify-only and shared | Pending | Pending | |
| Apple Music | 1–10, Apple Music-only and shared | Pending | Pending | |

## Negative and recovery checks

| Scenario | Expected behavior | Actual |
| --- | --- | --- |
| Face up or briefly tilted | Waits; opens nothing | Pending |
| Lift during automatic countdown | Cancels and retains the card; a second flip requires the full delay | Pending |
| Repeated motion and return from the destination | No duplicate dispatch; nothing scans until **Next card** | Pending |
| Cancel manual countdown or end the game mid-countdown | Nothing opens; cancel keeps the card; ending clears approval | Pending |
| Other-service-only card or invalid QR | No handoff; neutral message and **Next card** | Pending |
| Deny camera access | Neutral recovery, including settings and deliberate retry | Pending |
| Failed or unconfirmed handoff | Neutral message, no retry, **Next card** works; label a simulated check as such | Pending |
| Optional haptic cues (#24) | When enabled, distinguish the start cue from the cancel cue. Put the phone down and check that the start cue itself does not cancel it. Disable cues in Player and with system settings; verify the turn still works. | Pending |

Attach the completed results to [#7](https://github.com/FaWald/FlipBeat/issues/7) without retaining camera images. A person must confirm both ten-trial streaks and all mandatory physical checks before finalizing the printed encoding in [#8](https://github.com/FaWald/FlipBeat/issues/8).

The [draft QR print trial](card-qr-draft.md) can be run on the same Android phone. Record draft-card results separately from the proof-of-concept fixtures.
