import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flipbeat_player/player.dart';
import 'package:flipbeat_player/game.dart' show CountdownCue, PlayCue;
import 'package:flipbeat_player/orientation.dart';
import 'package:flipbeat_player/song_link.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';

const track = 'https://open.spotify.com/track/0123456789abcdEFGHIJKL';
const other = 'https://open.spotify.com/track/zzzzzzzzzzzzzzzzzzzzzz';
const appleTrack = 'https://music.apple.com/us/album/test/1234?i=9876';

class Phone {
  final requests = <Uri>[];
  final samples = StreamController<OrientationSample>.broadcast(sync: true);
  final awake = <bool>[];
  Future<void> Function(bool)? wakeControl;
  PlayCue? playCue;
  MusicService preferred = MusicService.spotify;
  var settingsVisits = 0;
  late VoidCallback cameraFailed;
  Future<bool> Function() dispatch = () async => true;
  late ValueChanged<List<String?>> frame;

  Widget app() => Player(
    scanner: (onFrame, onFailure) {
      frame = onFrame;
      cameraFailed = onFailure;
      return const Text('Camera preview');
    },
    handoff: (destination) async {
      requests.add(destination);
      return dispatch();
    },
    keepAwake: (enabled) async {
      awake.add(enabled);
      await wakeControl?.call(enabled);
    },
    playCue: playCue,
    orientation: samples.stream,
    preferredService: preferred,
    savePreference: (service) async => preferred = service,
    openCameraSettings: () async => settingsVisits++,
  );
}

Future<void> tap(WidgetTester tester, String label) async {
  await tester.ensureVisible(find.text(label));
  await tester.tap(find.text(label));
  await tester.pump();
}

Future<void> roundTrip(WidgetTester tester) async {
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.paused);
  await tester.pump(const Duration(seconds: 10));
  tester.binding.handleAppLifecycleStateChanged(AppLifecycleState.resumed);
  await tester.pump();
}

void main() {
  testWidgets(
    'a failed screen-awake request does not interrupt a manual turn',
    (tester) async {
      final phone = Phone()
        ..wakeControl = (_) async =>
            throw Exception('Screen-awake unavailable');
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      phone.frame([track]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(milliseconds: 1999));
      expect(phone.requests, isEmpty);
      await tester.pump(const Duration(milliseconds: 1));
      await roundTrip(tester);
      expect(find.text('Link sent'), findsOneWidget);
      expect(phone.requests, [Uri.parse(track)]);
      expect(phone.awake, [true, false]);
      expect(tester.takeException(), isNull);
    },
  );

  testWidgets('shared V1 and draft QR examples open only the approved track', (
    tester,
  ) async {
    final examples = [
      for (final file in ['v1', 'draft-v1'])
        jsonDecode(
          File('../../shared/card-codes/$file.json').readAsStringSync(),
        ) as Map<String, dynamic>,
    ];
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    for (final service in MusicService.values) {
      await tap(tester, service.label);
      await tap(tester, 'Start game');
      final invalid = {
        for (final file in examples) ...file['invalid'] as List<dynamic>,
      };
      for (final payload in invalid) {
        final before = phone.requests.length;
        phone.frame([payload as String]);
        await tester.pump();
        expect(find.text('Unsupported card'), findsOneWidget, reason: payload);
        expect(phone.requests, hasLength(before));
        await tap(tester, 'Next card');
      }
      for (final example in examples.expand(
        (file) => file['valid'] as List<dynamic>,
      )) {
        final before = phone.requests.length;
        final expected = example['destinations'][service.name] as String?;
        phone.frame([example['payload'] as String]);
        await tester.pump();
        if (expected == null) {
          expect(find.text('No link for this service'), findsOneWidget);
          expect(phone.requests, hasLength(before));
        } else {
          await tap(tester, 'Start countdown');
          await tester.pump(const Duration(seconds: 2));
          await roundTrip(tester);
          expect(phone.requests.skip(before), [Uri.parse(expected)]);
          expect(find.text('Camera preview'), findsNothing);
        }
        await tap(tester, 'Next card');
      }
      await tap(tester, 'End game');
    }
  });

  testWidgets(
    'optional haptic cues follow countdown attempts without affecting handoff',
    (tester) async {
      final cues = <CountdownCue>[];
      final phone = Phone()
        ..playCue = (cue) async {
          cues.add(cue);
          if (cue == CountdownCue.cancelled) {
            throw Exception('Feedback unavailable');
          }
        };
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      phone.frame([track]);
      await tester.pump();
      expect(cues, isEmpty);
      await tap(tester, 'Start countdown');
      await tap(tester, 'Cancel');
      expect(cues, isEmpty);

      final toggle = find.widgetWithText(SwitchListTile, 'Haptic cues');
      await tester.ensureVisible(toggle);
      await tester.tap(toggle);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tap(tester, 'Cancel');
      await tester.pump(const Duration(seconds: 2));
      expect(cues, [CountdownCue.started, CountdownCue.cancelled]);
      expect(phone.requests, isEmpty);

      final epoch = DateTime.utc(2026);
      for (var sample = 0; sample < 48; sample++) {
        phone.samples.add((
          x: 0,
          y: 0,
          z: sample == 0 ? 9.81 : -9.81,
          timestamp: epoch.add(Duration(milliseconds: sample * 50)),
        ));
        await tester.pump(const Duration(milliseconds: 50));
      }
      await roundTrip(tester);
      expect(cues, [
        CountdownCue.started,
        CountdownCue.cancelled,
        CountdownCue.started,
      ]);
      expect(phone.requests, [Uri.parse(track)]);
    },
  );

  for (final german in [false, true]) {
    testWidgets(
      'a host recovers and completes a turn in ${german ? 'German' : 'English'}',
      (tester) async {
        final locale = Locale(german ? 'de' : 'en');
        tester.platformDispatcher.localesTestValue = [locale];
        addTearDown(tester.platformDispatcher.clearLocalesTestValue);
        await tester.binding.setSurfaceSize(const Size(360, 720));
        addTearDown(() => tester.binding.setSurfaceSize(null));
        tester.platformDispatcher.textScaleFactorTestValue = 1.5;
        addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
        final phone = Phone();
        await tester.pumpWidget(phone.app());
        String local(String en, String de) => german ? de : en;
        final start = local('Start game', 'Spiel starten');
        final countdown = local('Start countdown', 'Countdown starten');
        final next = local('Next card', 'Nächste Karte');
        await tap(tester, start);
        phone.cameraFailed();
        await tester.pump();
        expect(
          find.text(local('Camera unavailable', 'Kamera nicht verfügbar')),
          findsOneWidget,
        );
        await tap(
          tester,
          local('Open app settings', 'App-Einstellungen öffnen'),
        );
        expect(phone.settingsVisits, 1);
        await tap(tester, local('Try camera again', 'Kamera erneut versuchen'));
        phone.frame(['invalid']);
        await tester.pump();
        expect(
          find.text(local('Unsupported card', 'Ungeeignete Karte')),
          findsOneWidget,
        );
        await tap(tester, next);
        phone.frame([appleTrack]);
        await tester.pump();
        expect(
          find.text(
            local('No link for this service', 'Kein Link für diesen Dienst'),
          ),
          findsOneWidget,
        );
        await tap(tester, next);
        phone.dispatch = () async => throw Exception('secret: $track');
        phone.frame([track]);
        await tester.pump();
        await tap(tester, countdown);
        await tap(tester, local('Cancel', 'Abbrechen'));
        await tester.pump(const Duration(seconds: 2));
        expect(phone.requests, isEmpty);
        await tap(tester, countdown);
        await tester.pump(const Duration(seconds: 2));
        expect(
          find.text(local('Could not confirm handoff', 'Übergabe unbestätigt')),
          findsOneWidget,
        );
        expect(find.textContaining(RegExp('secret|https:')), findsNothing);
        await tap(tester, next);
        phone.dispatch = () async => true;
        phone.frame([track]);
        await tester.pump();
        await tap(tester, countdown);
        await tester.pump(const Duration(seconds: 2));
        await roundTrip(tester);
        expect(find.text(local('Link sent', 'Link gesendet')), findsOneWidget);
        expect(find.text('Camera preview'), findsNothing);
        expect(phone.requests, [Uri.parse(track), Uri.parse(track)]);
        await tap(tester, local('End game', 'Spiel beenden'));
        expect(find.text(start), findsOneWidget);
        expect(tester.takeException(), isNull);
      },
    );
  }

  testWidgets('a temporary shared card opens only the approved recording', (
    tester,
  ) async {
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    const fixture = 'FLIPBEAT-POC\n$track\n$appleTrack';
    await tap(tester, 'Start game');
    for (final invalid in [
      'FLIPBEAT-V1\n$track\n$appleTrack',
      'FLIPBEAT-POC\n$track\n$other',
      'FLIPBEAT-POC\n$track\nhttps://music.apple.com/us/album/test/1234',
      '$fixture\n$other',
    ]) {
      phone.frame([invalid]);
      await tester.pump();
      expect(find.text('Unsupported card'), findsOneWidget);
      await tap(tester, 'Next card');
    }
    expect(phone.requests, isEmpty);
    phone.frame([fixture]);
    await tester.pump();
    await tap(tester, 'Start countdown');
    await tester.pump(const Duration(seconds: 2));
    await roundTrip(tester);
    expect(phone.requests, [Uri.parse(track)]);
    expect(find.text('Camera preview'), findsNothing);
    await tap(tester, 'End game');
    await tap(tester, 'Apple Music');
    await tap(tester, 'Start game');
    phone.frame([fixture]);
    await tester.pump();
    await tap(tester, 'Start countdown');
    await tester.pump(const Duration(seconds: 2));
    await roundTrip(tester);
    expect(phone.requests, [Uri.parse(track), Uri.parse(appleTrack)]);
    await tap(tester, 'Next card');
    expect(find.text('Camera preview'), findsOneWidget);
  });

  testWidgets('a lost motion stream cannot launch a song at expiry', (
    tester,
  ) async {
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    await tap(tester, 'Start game');
    phone.frame([track]);
    await tester.pump();
    final epoch = DateTime.utc(2025);
    var ms = 0;
    Future<void> sample(int elapsed) async {
      ms += elapsed;
      phone.samples.add((
        x: 0,
        y: 0,
        z: -9.81,
        timestamp: epoch.add(Duration(milliseconds: ms)),
      ));
      await tester.pump(Duration(milliseconds: elapsed));
    }

    for (var n = 0; n < 4; n++) {
      await sample(150);
    }
    expect(find.text('Card ready'), findsOneWidget);
    for (var n = 0; n < 7; n++) {
      await sample(50);
    }
    expect(find.text('Get ready'), findsOneWidget);
    for (var n = 0; n < 38; n++) {
      await sample(50);
    }
    await tester.pump(const Duration(milliseconds: 50));
    expect(phone.requests, isEmpty);
    await tester.pump(const Duration(milliseconds: 60));
    expect(find.text('Card ready'), findsOneWidget);
    expect(phone.requests, isEmpty);
  });

  testWidgets(
    'camera denial and a failed handoff allow a later successful scan',
    (tester) async {
      final phone = Phone();
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      final staleFrame = phone.frame;
      final staleError = phone.cameraFailed;
      phone.cameraFailed();
      await tester.pump();
      expect(find.text('Camera unavailable'), findsOneWidget);
      expect(find.text('Camera preview'), findsNothing);
      staleFrame([track]);
      await tap(tester, 'Open app settings');
      expect(phone.settingsVisits, 1);
      await roundTrip(tester);
      expect(find.text('Camera preview'), findsNothing);
      await tap(tester, 'Try camera again');
      staleError();
      staleFrame([other]);
      await tester.pump();
      expect(find.text('Camera preview'), findsOneWidget);
      phone.dispatch = () async => false;
      phone.frame([track]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 2));
      await roundTrip(tester);
      expect(phone.requests, [Uri.parse(track)]);
      await tap(tester, 'Next card');
      phone.dispatch = () async => true;
      phone.frame([other]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 2));
      expect(find.text('Link sent'), findsOneWidget);
      expect(phone.requests, [Uri.parse(track), Uri.parse(other)]);
    },
  );

  testWidgets('approve one service per game and skip mismatched tracks', (
    tester,
  ) async {
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    await tap(tester, 'Start game');
    phone.frame([appleTrack]);
    await tester.pump();
    expect(find.text('No link for this service'), findsOneWidget);
    await tap(tester, 'End game');
    await tap(tester, 'Apple Music');
    await tap(tester, 'Start game');
    for (final invalid in [
      'https://music.apple.com/us/album/test/1234',
      'https://music.apple.com/us/album/test/1234?i=2&i=3',
      'https://music.apple.com/us/playlist/test/pl.example',
    ]) {
      phone.frame([invalid]);
      await tester.pump();
      expect(find.text('Unsupported card'), findsOneWidget);
      await tap(tester, 'Next card');
    }
    phone.frame([track]);
    await tester.pump();
    expect(find.text('No link for this service'), findsOneWidget);
    await tap(tester, 'Next card');
    phone.frame(['$appleTrack&itsct=share']);
    await tester.pump();
    await tap(tester, 'Start countdown');
    await tester.pump(const Duration(seconds: 2));
    await roundTrip(tester);
    expect(phone.requests, [Uri.parse(appleTrack)]);
    await tap(tester, 'Next card');
    phone.frame([appleTrack]);
    await tester.pump();
    await tap(tester, 'Start countdown');
    await tap(tester, 'End game');
    await tester.pump(const Duration(seconds: 3));
    expect(phone.requests, [Uri.parse(appleTrack)]);
    expect(find.text('Camera preview'), findsNothing);
    await tester.pumpWidget(const SizedBox());
    await tester.pumpWidget(phone.app());
    expect(find.text('Camera preview'), findsNothing);
    await tap(tester, 'Start game');
    phone.frame([track]);
    await tester.pump();
    expect(find.text('No link for this service'), findsOneWidget);
  });

  testWidgets(
    'a stable face-down turn cancels on lift and starts a fresh delay',
    (tester) async {
      final phone = Phone();
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      expect(phone.samples.hasListener, isFalse);
      phone.frame([track]);
      await tester.pump();
      expect(phone.samples.hasListener, isTrue);
      final epoch = DateTime.utc(2025);
      var ms = 0;
      Future<void> sample(double x, double z, {int elapsed = 50}) async {
        ms += elapsed;
        phone.samples.add((
          x: x,
          y: 0,
          z: z,
          timestamp: epoch.add(Duration(milliseconds: ms)),
        ));
        await tester.pump(Duration(milliseconds: elapsed));
      }

      for (var n = 0; n < 8; n++) {
        await sample(0, 9.81);
        await sample(4.4, -8.8); // Beyond 25 degrees.
      }
      expect(find.text('Card ready'), findsOneWidget);
      // At 25 degrees, six 50 ms samples span only 250 ms.
      for (var n = 0; n < 6; n++) {
        await sample(0.42261826174069944, -0.9063077870366499);
      }
      expect(find.text('Card ready'), findsOneWidget);
      await sample(0.42261826174069944, -0.9063077870366499);
      expect(find.text('Get ready'), findsOneWidget);
      for (var n = 0; n < 38; n++) {
        await sample(0, -9.81);
      }
      await sample(0, 9.81, elapsed: 49);
      expect(phone.requests, isEmpty);
      expect(find.text('Card ready'), findsOneWidget);
      for (var n = 0; n < 7; n++) {
        await sample(0, -9.81);
      }
      expect(find.text('Get ready'), findsOneWidget);
      await tap(tester, 'Cancel');
      for (var n = 0; n < 12; n++) {
        await sample(0, -9.81);
      }
      expect(find.text('Card ready'), findsOneWidget);
      await sample(0, 9.81);
      for (var n = 0; n < 7; n++) {
        await sample(0, -9.81);
      }
      for (var n = 0; n < 41; n++) {
        await sample(0, -9.81);
      }
      expect(phone.requests, [Uri.parse(track)]);
      expect(phone.awake, [true, false, true, false, true, false]);
      expect(phone.samples.hasListener, isFalse);
    },
  );

  testWidgets(
    'use the same selectable delay for manual starts without motion',
    (tester) async {
      final phone = Phone();
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      for (final seconds in [1, 3]) {
        phone.frame([track]);
        await tester.pump();
        await tester.tap(find.text('$seconds s'));
        await tester.pump();
        await tap(tester, 'Start countdown');
        expect(phone.samples.hasListener, isFalse);
        await tester.pump(Duration(milliseconds: seconds * 1000 - 1));
        expect(find.text('Get ready'), findsOneWidget);
        await tester.pump(const Duration(milliseconds: 1));
        expect(find.text('Link sent'), findsOneWidget);
        await tap(tester, 'Next card');
      }
      expect(phone.requests, [Uri.parse(track), Uri.parse(track)]);
    },
  );

  testWidgets(
    'German host sees the warning and a visible two-second countdown',
    (tester) async {
      tester.platformDispatcher.localesTestValue = const [Locale('de', 'DE')];
      addTearDown(tester.platformDispatcher.clearLocalesTestValue);
      await tester.binding.setSurfaceSize(const Size(360, 720));
      addTearDown(() => tester.binding.setSurfaceSize(null));
      final phone = Phone();
      await tester.pumpWidget(phone.app());
      await tester.pumpAndSettle();
      expect(find.textContaining('Sperrbildschirm'), findsOneWidget);
      await tap(tester, 'Spiel starten');
      phone.frame([track]);
      await tester.pump();
      expect(find.text('Karte bereit'), findsOneWidget);
      await tap(tester, 'Countdown starten');
      expect(find.text('2'), findsOneWidget);
      await tester.pump(const Duration(seconds: 1));
      expect(find.text('1'), findsOneWidget);
      await tap(tester, 'Abbrechen');
      await tap(tester, 'Spiel beenden');
      expect(find.text('Spiel starten'), findsOneWidget);
      expect(phone.requests, isEmpty);
    },
  );

  testWidgets('a background interruption cancels a pending countdown', (
    tester,
  ) async {
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    await tap(tester, 'Start game');
    phone.frame([track]);
    await tester.pump();
    await tap(tester, 'Start countdown');
    await roundTrip(tester);
    expect(phone.requests, isEmpty);
    expect(find.text('Card ready'), findsOneWidget);
  });

  testWidgets('a failed or uncertain handoff cannot retry or leak the link', (
    tester,
  ) async {
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    await tap(tester, 'Start game');
    final lateResponse = Completer<bool>();
    for (final outcome in <Future<bool> Function()>[
      () async => false,
      () async => throw Exception('secret: $track'),
      () => lateResponse.future,
    ]) {
      phone.dispatch = outcome;
      final before = phone.requests.length;
      phone.frame([track]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 2));
      await roundTrip(tester);
      expect(find.text('Could not confirm handoff'), findsOneWidget);
      expect(
        find.textContaining(RegExp('secret|0123456789|https:')),
        findsNothing,
      );
      expect(find.text('Camera preview'), findsNothing);
      expect(phone.requests, List.filled(before + 1, Uri.parse(track)));
      await tap(tester, 'Next card');
    }
    lateResponse.complete(true);
    await tester.pump();
    expect(find.text('Camera preview'), findsOneWidget);
  });

  testWidgets(
    'return waits for Next card before the same card can be scanned again',
    (tester) async {
      final phone = Phone();
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      final oldCamera = phone.frame;
      oldCamera([track]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 2));
      await roundTrip(tester);
      oldCamera([other]);
      await tester.pump(const Duration(seconds: 3));
      expect(find.text('Link sent'), findsOneWidget);
      expect(find.text('Camera preview'), findsNothing);
      expect(phone.requests, [Uri.parse(track)]);
      await tap(tester, 'Next card');
      expect(find.text('Camera preview'), findsOneWidget);
      oldCamera([other]);
      phone.frame([track]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 2));
      expect(phone.requests, [Uri.parse(track), Uri.parse(track)]);
    },
  );

  testWidgets(
    'ending during countdown discards approval, scan and pending work',
    (tester) async {
      final phone = Phone();
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      final oldCamera = phone.frame;
      oldCamera([track]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 1));
      await tap(tester, 'End game');
      await tester.pump(const Duration(seconds: 4));
      expect(phone.requests, isEmpty);
      expect(find.text('Camera preview'), findsNothing);
      expect(find.text('Start countdown'), findsNothing);
      await tap(tester, 'Start game');
      oldCamera([track]);
      await tester.pump();
      expect(find.text('Camera preview'), findsOneWidget);
      phone.frame([other]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 2));
      expect(phone.requests, [Uri.parse(other)]);
    },
  );

  testWidgets(
    'rejects unsafe or ambiguous scans, then opens a clean share link',
    (tester) async {
      final phone = Phone();
      await tester.pumpWidget(phone.app());
      await tap(tester, 'Start game');
      for (final codes in <List<String?>>[
        [track, other],
        [null],
        [''],
        ['http://open.spotify.com/track/0123456789abcdEFGHIJKL'],
        ['https://spotify.link/secret'],
        ['https://example.net/track/0123456789abcdEFGHIJKL'],
        [track.replaceFirst('.com', '.com.secret.net')],
        [track.replaceFirst('.com', '.com@secret.net')],
        [track.replaceFirst('open', 'secret@open')],
        [track.replaceFirst('open', '%6fpen')],
        [track.replaceFirst('.com', '.com:8080')],
        [track.replaceFirst('track', 'playlist')],
        [track.replaceFirst('track', 'album')],
        [track.replaceFirst('track', 'episode')],
        [track.replaceFirst('track', 'secret/../track')],
        ['https://open.spotify.com/track/short'],
        ['$track!'],
        ['$track\n'],
        ['$track\n$other'],
        ['$track?si=one&si=two'],
        ['$track?track=secret'],
        ['$track#secret'],
      ]) {
        phone.frame(codes);
        await tester.pump(const Duration(seconds: 3));
        expect(find.text('Unsupported card'), findsOneWidget, reason: '$codes');
        expect(
          find.textContaining(RegExp('secret|0123456789|https:')),
          findsNothing,
        );
        expect(phone.requests, isEmpty);
        await tap(tester, 'Next card');
      }
      phone.frame([
        'https://open.spotify.com/intl-de/track/0123456789abcdEFGHIJKL?si=abc-123_xyz',
      ]);
      await tester.pump();
      await tap(tester, 'Start countdown');
      await tester.pump(const Duration(seconds: 2));
      expect(phone.requests, [Uri.parse(track)]);
    },
  );

  testWidgets('cancel keeps the card but restarts the full delay', (
    tester,
  ) async {
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    await tap(tester, 'Start game');
    phone.frame([track]);
    await tester.pump();
    await tap(tester, 'Start countdown');
    await tester.pump(const Duration(milliseconds: 1999));
    await tap(tester, 'Cancel');
    expect(find.text('Card ready'), findsOneWidget);
    expect(find.text('Camera preview'), findsNothing);
    await tap(tester, 'Start countdown');
    await tester.pump(const Duration(milliseconds: 1999));
    expect(phone.requests, isEmpty);
    await tester.pump(const Duration(milliseconds: 1));
    expect(phone.requests, [Uri.parse(track)]);
  });

  testWidgets('approval, one scan, manual start and exactly one handoff', (
    tester,
  ) async {
    final phone = Phone();
    await tester.pumpWidget(phone.app());
    expect(find.textContaining('lock screen'), findsOneWidget);
    expect(find.textContaining('Spotify'), findsWidgets);
    expect(find.text('Camera preview'), findsNothing);
    await tap(tester, 'Start game');
    expect(find.text('Camera preview'), findsOneWidget);
    phone.frame([track]);
    phone.frame([other]);
    await tester.pump();
    expect(find.text('Camera preview'), findsNothing);
    expect(find.text('Card ready'), findsOneWidget);
    await tester.pump(const Duration(seconds: 5));
    expect(phone.requests, isEmpty);
    await tester.tap(find.text('Start countdown'));
    await tap(tester, 'Start countdown');
    expect(find.text('Cancel'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 1999));
    expect(phone.requests, isEmpty);
    await tester.pump(const Duration(milliseconds: 1));
    expect(phone.requests, [Uri.parse(track)]);
    expect(find.text('Next card'), findsOneWidget);
    expect(find.textContaining('0123456789'), findsNothing);
  });
}
