# FlipBeat Player

From `apps/player`, use Flutter stable 3.50.4 (Dart 3.14.4), JDK 17
and an Android SDK with platform 36, build tools and approved licenses.

```sh
flutter pub get
flutter analyze
flutter test
flutter build apk --debug
flutter run -d <android-device-id>
```

The Android target requires API 24 or later. The debug build uses a debug
key and includes the network permission Flutter debugging needs. The release
manifest removes internet access; use an authorized signed release candidate
for device privacy checks. The scanner uses the bundled on-device model.
FlipBeat has no analytics, storage of scanned data or playback API.

## Print and try one turn

Run `dart run tool/print_card.dart` and print the resulting `spotify-card.svg`
at 100% scale. Cut along the 65 mm outline. This temporary QR contains only
the ordinary [Spotify song link](https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl)
for *Cut To The Feeling* by Carly Rae Jepsen, under the project's
[ordinary handoff decision](../../docs/product-decisions.md#privacy-and-rights).
The generator is offline and includes no recording or artwork. Pass another
permitted Spotify track URL as the first argument to substitute your own card.
Pass a permitted Apple Music track share URL (including the `i` parameter if
shared from an album page) to generate `apple-music-card.svg` instead. For
the same recording as the Spotify example:

```sh
dart run tool/print_card.dart "https://music.apple.com/us/song/cut-to-the-feeling/1445304939"
```

Print the Apple Music card at the same scale. Only the share URL is encoded;
no media is downloaded or embedded. Use synthetic links in automation.

For the shared fixture, run `dart run tool/print_card.dart --shared` and print
`shared-poc-card.svg` at 100%. The tester should expect *Cut To The Feeling*
by Carly Rae Jepsen at the two destinations documented above; the playable face
has only the QR code. A temporary `FLIPBEAT-POC` marker identifies the payload,
followed by one validated track link per service on separate lines. It is not
FlipBeat V1. To substitute your own permitted pair for the same recording, pass
both links after `--shared`.

To test the proposed V1 encoding with a recent Android build, run
`dart run tool/print_card.dart --draft`. This generates three marked 65 mm SVGs.
See the [draft format and print trial](../../docs/card-qr-draft.md) for expected
destinations and measurements. The draft is distinct from published V1 cards.
Use `dart run tool/print_card.dart --v1` for the three [V1 samples](../../docs/card-qr-v1.md).

1. Read the spoiler warning, choose one service and approve it with **Start game**. Allow
   camera access. Present the QR, then check that the camera stops.
2. Lay the phone face down, or tap **Start countdown**. Lift during an automatic
   countdown or use **Cancel** to keep the scan and try again. The default delay
   is two seconds; you can choose one, two or three. Verify the recording in
   the music app or browser. A tap on Play may be necessary.
3. Stop playback there and return manually. Check that the camera remains
   off until **Next card**, then repeat with the same card. **End game**
   clears approval and cancels any countdown.

Only canonical `https://open.spotify.com/track/` links with a 22-character
alphanumeric ID are accepted, optionally with `intl-xx/` before `track/`,
a trailing slash and a single `si` share parameter. The destination is rebuilt
from the ID. Apple Music accepts a single-track song URL or an album share URL
with exactly one numeric `i` selector. Player removes the share query fields
other than the selector. Validation cannot establish catalog availability or
app routing.
UI tests substitute the camera, clock, screen-awake control and dispatch.
**Haptic cues** are off by default. Enable them for a brief start and cancel
cue on supported devices. Play continues if the phone suppresses feedback.
If the camera is unavailable, allow access in the app settings and select
**Try camera again**. Returning from settings does not start the camera.
Physical Android verification is a separate milestone.

## Android CI and signing

The [Android workflow](../../.github/workflows/player-android.yml) uses Flutter
3.50.4, JDK 17, Android Command Line Tools 12.0, platform 36, build tools
36.0.0 and NDK 28.2.13676358. Successful `main` runs upload a revision-tagged
debug APK, identity and checksum when the owner has approved public access
and set the repository Actions variable `ALLOW_PUBLIC_TEST_ARTIFACTS=true`.
Use `adb install app-debug.apk` with USB debugging enabled, then run the
printed-card turn above. Record the device model, OS, APK version, artifact
digest, external destination and return behavior. Debug and signed APKs for
the same application ID cannot replace each other if their keys differ.

An owner configures the `android-release` GitHub environment with required
reviewers and deployment restricted to protected `main`. Store the base64
keystore in environment secret `KEYSTORE_BASE64`, its passwords and alias in
`STORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD`, and the public certificate
fingerprint in environment variable `SIGNER_SHA256`. GitHub Actions artifacts
from the public repository are downloadable by repository readers. Set
`ALLOW_PUBLIC_SIGNED_ARTIFACTS=true` in `android-release` only after approving
that access. Dispatch the workflow
from `main` with **signed_release** enabled and approve that job. It verifies
both signatures and package identities and produces the signed APK, AAB and build record. No store
upload is performed. Without access, approval or credentials, signing and
acceptance remain pending.

## Locale check

Player follows the phone's app or system language (`Deutsch` or `English`;
English is the fallback). Change the language in system settings, relaunch,
and repeat the turn and the denial/recovery steps in both languages. Camera
permission prompts use the operating system's language and wording.

## iPhone development build

Use macOS 26, Xcode 26.6 and Flutter 3.50.4. Connect an iPhone with iOS 15
or later, trust the Mac, enable Developer Mode and open `ios/Runner.xcworkspace`.
In Runner signing settings, choose an authorized development team for bundle
ID `com.waldhuber.flipbeat.flipbeatPlayer`. Keep personal signing changes out
of source control. From `apps/player`, run `flutter pub get --enforce-lockfile`,
`flutter analyze`, `flutter test`, then `flutter run -d <iphone-device-id>`.

Using the printed single-track cards above, run a Spotify session and an Apple
Music session. Check permission denial and retry, invalid and mismatched cards,
face-up waiting, stable face-down start, lifting during the countdown, and manual
start and cancel. Confirm the correct external recording once per completed turn,
then return and check that scanning waits for **Next card**. Record the iPhone
model, OS, commit and build version, actual destination and observed outcomes in
[#23](https://github.com/FaWald/FlipBeat/issues/23). A simulator does not pass.

## iOS archive and TestFlight

The [macOS workflow](../../.github/workflows/player-ios.yml) runs the widget
suite and creates an unsigned archive with build identity. Successful `main`
runs upload it under the same `ALLOW_PUBLIC_TEST_ARTIFACTS` approval. The
unsigned archive cannot be installed. For a signed TestFlight candidate, the owner registers the bundle
ID and app in App Store Connect, supplies an Apple Distribution certificate
with its private key and an App Store Connect profile for the app, and assigns
an authorized uploader (Account Holder, Admin, App Manager or Developer with
the app access needed to upload) and a tester.

Restrict the `ios-release` environment to protected `main` and require a
reviewer. Set environment secrets `DISTRIBUTION_CERTIFICATE_BASE64` (PKCS#12),
`DISTRIBUTION_CERTIFICATE_PASSWORD` and `APP_STORE_PROFILE_BASE64`, and set
environment variable `APPLE_TEAM_ID`. Set `ALLOW_PUBLIC_SIGNED_ARTIFACTS=true`
in `ios-release` only after approving public artifact access. Dispatch from `main` with **signed_release**
and approve the signing job. It verifies bundle, build number, team and signature
and exports the IPA for the recorded revision. No upload occurs in CI.

Obtain separate approval for upload and invitations. An authorized uploader
can then use Transporter to upload the IPA to TestFlight. Record the installed
build number and iOS version, launch, scan a card, verify the recording and return
to Player. Attach the evidence to [#29](https://github.com/FaWald/FlipBeat/issues/29).
Keep it open if signing, approval, installation or a device check is missing.
