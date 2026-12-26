import 'dart:async';

import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import 'package:mobile_scanner/mobile_scanner.dart';
import 'package:sensors_plus/sensors_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import 'game.dart';
import 'player.dart';
import 'song_link.dart';

const _settings = MethodChannel('flipbeat/player_settings');

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  var preferred = MusicService.spotify;
  try {
    if (await _settings.invokeMethod<String>('getPreferredService') ==
        MusicService.appleMusic.name) {
      preferred = MusicService.appleMusic;
    }
  } on Exception {
    // The game can start even when local preferences are unavailable.
  }
  runApp(
    Player(
      preferredService: preferred,
      savePreference: (service) =>
          _settings.invokeMethod<void>('setPreferredService', service.name),
      scanner: (onFrame, onFailure) => CardCamera(onFrame, onFailure),
      openCameraSettings: () => _settings.invokeMethod<void>('openAppSettings'),
      handoff: (destination) =>
          launchUrl(destination, mode: LaunchMode.externalApplication),
      keepAwake: (enabled) => WakelockPlus.toggle(enable: enabled),
      playCue: (cue) => switch (cue) {
        CountdownCue.started => HapticFeedback.selectionClick(),
        CountdownCue.cancelled => HapticFeedback.lightImpact(),
      },
      orientation:
          accelerometerEventStream(
            samplingPeriod: const Duration(milliseconds: 50),
          ).map(
            (event) => (
              x: event.x,
              y: event.y,
              z: event.z,
              timestamp: event.timestamp,
            ),
          ),
    ),
  );
}

class CardCamera extends StatefulWidget {
  const CardCamera(this.onFrame, this.onFailure, {super.key});
  final ValueChanged<List<String?>> onFrame;
  final VoidCallback onFailure;

  @override
  State<CardCamera> createState() => _CardCameraState();
}

class _CardCameraState extends State<CardCamera> with WidgetsBindingObserver {
  final controller = MobileScannerController(
    formats: const [BarcodeFormat.qrCode],
    returnImage: false,
  );

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (!controller.value.hasCameraPermission || controller.value.isStarting) {
      return;
    }
    if (state == AppLifecycleState.resumed) {
      unawaited(controller.start());
    } else if (state == AppLifecycleState.inactive) {
      unawaited(controller.stop());
    }
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    unawaited(controller.dispose());
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MobileScanner(
    controller: controller,
    onDetect: (capture) {
      if (mounted) {
        widget.onFrame([for (final code in capture.barcodes) code.rawValue]);
      }
    },
    errorBuilder: (_, _) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (mounted) widget.onFailure();
      });
      return const SizedBox.shrink();
    },
  );
}
