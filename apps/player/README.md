# FlipBeat Player · Android proof of concept

From `apps/player`, use Flutter stable 3.50.4 (Dart 3.14.4), JDK 17
and an Android SDK with platform 36, build tools and approved licenses.

```sh
flutter pub get
flutter analyze
flutter test
flutter build apk --debug
flutter run -d <android-device-id>
```

The Android target requires API 24 or later. This is a local test build;
release signing also uses the debug key. For device privacy checks use
`flutter run --release` (the release manifest removes internet access;
Flutter debugging needs it). The scanner uses the bundled on-device model.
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
If the camera is unavailable, allow access in the app settings and select
**Try camera again**. Returning from settings does not start the camera.
Physical Android verification is a separate milestone.
