import 'package:material_ui/material_ui.dart' hide Step;

import 'game.dart';
import 'orientation.dart';
import 'song_link.dart';

typedef Scanner = Widget Function(
  ValueChanged<List<String?>> onFrame,
  VoidCallback onFailure,
);
const _mint = Color(0xff83f5c2);
const _ink = Color(0xff101020);

class Player extends StatefulWidget {
  const Player({
    super.key,
    required this.scanner,
    required this.handoff,
    required this.keepAwake,
    this.orientation,
    this.preferredService = MusicService.spotify,
    this.savePreference,
    this.playCue,
    required this.openCameraSettings,
  });

  final Scanner scanner;
  final Handoff handoff;
  final KeepAwake keepAwake;
  final Stream<OrientationSample>? orientation;
  final MusicService preferredService;
  final SavePreference? savePreference;
  final PlayCue? playCue;
  final Future<void> Function() openCameraSettings;

  @override
  State<Player> createState() => _PlayerState();
}

class _PlayerState extends State<Player> with WidgetsBindingObserver {
  bool _settingsUnavailable = false;
  late final game = Game(
    widget.handoff,
    widget.keepAwake,
    widget.orientation,
    widget.preferredService,
    widget.savePreference,
    widget.playCue,
  );

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    game.setForeground(state == AppLifecycleState.resumed);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    game.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    title: 'FlipBeat Player',
    debugShowCheckedModeBanner: false,
    supportedLocales: const [Locale('en'), Locale('de')],
    localizationsDelegates: GlobalMaterialLocalizations.delegates,
    theme: ThemeData(
      colorScheme: ColorScheme.fromSeed(
        seedColor: _mint,
        brightness: Brightness.dark,
        surface: _ink,
        primary: _mint,
        onPrimary: _ink,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          minimumSize: const Size.fromHeight(58),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 17),
        ),
      ),
    ),
    home: ListenableBuilder(
      listenable: game,
      builder: (context, _) => screen(context),
    ),
  );

  Widget screen(BuildContext context) {
    final de = Localizations.localeOf(context).languageCode == 'de';
    final (title, hint, icon) = switch (game.step) {
      Step.welcome => (
        de ? 'Musikdienst wählen' : 'Choose a music service',
        de
            ? 'Mit dem Start erlaubst du Links zum gewählten Dienst für dieses Spiel.'
            : 'Start game to allow links to the selected service for this game.',
        Icons.graphic_eq_rounded,
      ),
      Step.scanning => (
        de ? 'Karte scannen' : 'Scan a card',
        de
            ? 'Halte genau einen QR-Code in den Rahmen.'
            : 'Fit one QR code inside the frame.',
        Icons.qr_code_scanner,
      ),
      Step.cameraUnavailable => (
        de ? 'Kamera nicht verfügbar' : 'Camera unavailable',
        de
            ? 'Erlaube den Kamerazugriff. Öffne bei Bedarf die App-Einstellungen und versuche es danach erneut.'
            : 'Allow camera access. Open app settings if needed, then return and try again.',
        Icons.no_photography_outlined,
      ),
      Step.ready => (
        de ? 'Karte bereit' : 'Card ready',
        de
            ? 'Lege das Handy mit dem Display nach unten oder starte manuell.'
            : 'Place the phone face down or start manually.',
        Icons.check_rounded,
      ),
      Step.countdown => (
        de ? 'Gleich geht’s los' : 'Get ready',
        de
            ? 'Abbrechen behält die Karte.'
            : 'Cancel to keep the card for another try.',
        Icons.timer,
      ),
      Step.opening => (
        de ? 'Link wird geöffnet' : 'Opening link',
        game.preferred.label,
        Icons.open_in_new,
      ),
      Step.sent => (
        de ? 'Link gesendet' : 'Link sent',
        de
            ? 'Startet und stoppt die Musik in der App oder im Browser. Kommt dann hierher zurück.'
            : 'Use the app or browser to play and stop the music, then return here.',
        Icons.open_in_new_rounded,
      ),
      Step.failed => (
        de ? 'Übergabe unbestätigt' : 'Could not confirm handoff',
        de
            ? 'Prüfe die App oder den Browser. Kein automatischer Neuversuch.'
            : 'Check the app or browser. FlipBeat won’t retry.',
        Icons.info_outline,
      ),
      Step.rejected => (
        de ? 'Ungeeignete Karte' : 'Unsupported card',
        de
            ? 'Nutze eine unterstützte FlipBeat-Testkarte oder einen QR-Code für einen einzelnen Spotify- oder Apple-Music-Titel.'
            : 'Use a supported FlipBeat test card or a QR code for one Spotify or Apple Music track.',
        Icons.layers_clear_outlined,
      ),
      Step.mismatch => (
        de ? 'Kein Link für diesen Dienst' : 'No link for this service',
        de
            ? 'Überspringe die Karte. Deine Dienstwahl bleibt erhalten.'
            : 'Skip the card to keep playing with your chosen service.',
        Icons.layers_clear_outlined,
      ),
    };
    final action = switch (game.step) {
      Step.welcome => (de ? 'Spiel starten' : 'Start game', game.startGame),
      Step.ready => (
        de ? 'Countdown starten' : 'Start countdown',
        game.startCountdown,
      ),
      Step.countdown => (de ? 'Abbrechen' : 'Cancel', game.cancel),
      Step.cameraUnavailable => (
        de ? 'Kamera erneut versuchen' : 'Try camera again',
        game.retryCamera,
      ),
      Step.rejected ||
      Step.mismatch ||
      Step.failed ||
      Step.sent => (de ? 'Nächste Karte' : 'Next card', game.nextCard),
      _ => null,
    };
    return Scaffold(
      appBar: AppBar(
        title: const Text(
          'FlipBeat',
          style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: -1),
        ),
        leading: const Icon(Icons.graphic_eq_rounded, color: _mint, size: 32),
        titleSpacing: 0,
        actions: [
          if (game.step != Step.welcome)
            TextButton(
              onPressed: game.end,
              child: Text(de ? 'Spiel beenden' : 'End game'),
            ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            key: ValueKey(game.step),
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 390),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (game.step == Step.scanning)
                    Container(
                      height: 260,
                      width: 260,
                      decoration: BoxDecoration(
                        border: Border.all(color: _mint, width: 3),
                        borderRadius: BorderRadius.circular(26),
                      ),
                      child: ClipRRect(
                        borderRadius: BorderRadius.circular(23),
                        child: widget.scanner(game.scan, game.cameraFailed),
                      ),
                    )
                  else if (game.step == Step.countdown)
                    _Countdown(game.delay)
                  else
                    Transform.rotate(
                      angle: -0.12,
                      child: Container(
                        width: 96,
                        height: 96,
                        decoration: BoxDecoration(
                          color: _mint,
                          borderRadius: BorderRadius.circular(28),
                          boxShadow: const [
                            BoxShadow(
                              color: Color(0xff9f81ff),
                              offset: Offset(10, 9),
                            ),
                          ],
                        ),
                        child: Icon(icon, size: 70, color: _ink),
                      ),
                    ),
                  const SizedBox(height: 36),
                  Semantics(
                    liveRegion: true,
                    header: true,
                    child: Text(
                      title,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        fontSize: 32,
                        fontWeight: FontWeight.w900,
                        letterSpacing: -1,
                        height: 1.1,
                      ),
                    ),
                  ),
                  const SizedBox(height: 14),
                  Text(
                    hint,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: Color(0xffcdcada),
                      fontSize: 17,
                      height: 1.4,
                    ),
                  ),
                  if (game.step == Step.ready) ...[
                    const SizedBox(height: 18),
                    Text(de ? 'Wartezeit' : 'Countdown delay'),
                    SegmentedButton<int>(
                      segments: [
                        for (final seconds in [1, 2, 3])
                          ButtonSegment(
                            value: seconds,
                            label: Text('$seconds s'),
                          ),
                      ],
                      selected: {game.delay.inSeconds},
                      onSelectionChanged: (value) =>
                          game.setDelay(value.single),
                    ),
                  ],
                  if (game.step == Step.welcome) ...[
                    const SizedBox(height: 18),
                    SegmentedButton<MusicService>(
                      segments: [
                        for (final service in MusicService.values)
                          ButtonSegment(
                            value: service,
                            label: Text(service.label),
                          ),
                      ],
                      selected: {game.preferred},
                      onSelectionChanged: (value) =>
                          game.chooseService(value.single),
                    ),
                    Container(
                      margin: const EdgeInsets.only(top: 18),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: const Color(0xff28253e),
                        borderRadius: BorderRadius.circular(18),
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.visibility_off_outlined,
                            color: Color(0xffd5bdff),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Text(
                              de
                                  ? 'App, Browser und Sperrbildschirm können die Lösung verraten.'
                                  : 'The app, browser or lock screen may reveal the answer.',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  if (widget.playCue != null &&
                      (game.step == Step.welcome || game.step == Step.ready))
                    SwitchListTile(
                      title: Text(de ? 'Haptische Hinweise' : 'Haptic cues'),
                      value: game.cuesEnabled,
                      onChanged: game.setCuesEnabled,
                    ),
                  if (action != null) ...[
                    const SizedBox(height: 26),
                    FilledButton(onPressed: action.$2, child: Text(action.$1)),
                  ],
                  if (game.step == Step.cameraUnavailable)
                    TextButton(
                      onPressed: () async {
                        try {
                          await widget.openCameraSettings();
                          if (mounted) {
                            setState(() => _settingsUnavailable = false);
                          }
                        } on Exception {
                          if (mounted) {
                            setState(() => _settingsUnavailable = true);
                          }
                        }
                      },
                      child: Text(
                        de ? 'App-Einstellungen öffnen' : 'Open app settings',
                      ),
                    ),
                  if (game.step == Step.cameraUnavailable &&
                      _settingsUnavailable)
                    Text(
                      de
                          ? 'Öffne die App-Einstellungen manuell.'
                          : 'Open app settings manually.',
                    ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _Countdown extends StatelessWidget {
  const _Countdown(this.delay);

  final Duration delay;

  @override
  Widget build(BuildContext context) => TweenAnimationBuilder<double>(
    tween: Tween(begin: 1, end: 0),
    duration: delay,
    builder: (context, value, _) => Stack(
      alignment: Alignment.center,
      children: [
        SizedBox.square(
          dimension: 155,
          child: CircularProgressIndicator(
            value: value,
            strokeWidth: 9,
            backgroundColor: const Color(0xff302a49),
          ),
        ),
        Text(
          '${(value * delay.inSeconds).ceil()}',
          style: const TextStyle(fontSize: 76, fontWeight: FontWeight.w900),
        ),
      ],
    ),
  );
}
