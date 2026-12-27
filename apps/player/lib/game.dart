import 'dart:async';

import 'package:flutter/foundation.dart';

import 'card_code.dart';
import 'song_link.dart';
import 'orientation.dart';

enum Step {
  welcome,
  scanning,
  cameraUnavailable,
  rejected,
  mismatch,
  ready,
  countdown,
  opening,
  sent,
  failed,
}

typedef Handoff = Future<bool> Function(Uri destination);
typedef KeepAwake = Future<void> Function(bool enabled);
typedef SavePreference = Future<void> Function(MusicService service);

enum CountdownCue { started, cancelled }

typedef PlayCue = Future<void> Function(CountdownCue cue);

class Game extends ChangeNotifier {
  Game(
    this._handoff,
    this._keepAwake,
    this._orientation,
    this._preferred,
    this._savePreference,
    this._playCue,
  );

  final Handoff _handoff;
  final KeepAwake _keepAwake;
  final Stream<OrientationSample>? _orientation;
  final SavePreference? _savePreference;
  final PlayCue? _playCue;
  bool cuesEnabled = false;
  MusicService _preferred;
  MusicService get preferred => _preferred;
  Step _step = Step.welcome;
  Step get step => _step;
  Uri? _destination;
  Timer? _timer;
  int _turn = 0;
  int _delaySeconds = 2;
  Duration get delay => Duration(seconds: _delaySeconds);
  bool _foreground = true;
  bool _automatic = false;
  bool _autoDue = false;
  bool _needsLift = false;
  StreamSubscription<OrientationSample>? _motion;
  DateTime? _stableSince;
  DateTime? _lastSample;
  Timer? _motionTimeout;
  static const _stability = Duration(milliseconds: 300);
  static const _maxSampleGap = Duration(milliseconds: 100);

  void _show(Step next) {
    _step = next;
    _syncMotion();
    notifyListeners();
  }

  void setDelay(int seconds) {
    if (step != Step.ready || seconds < 1 || seconds > 3) return;
    _delaySeconds = seconds;
    notifyListeners();
  }

  void setForeground(bool foreground) {
    _foreground = foreground;
    if (!foreground) cancel();
    _syncMotion();
  }

  void setCuesEnabled(bool enabled) {
    if (step != Step.welcome && step != Step.ready) return;
    cuesEnabled = enabled;
    notifyListeners();
  }

  Future<void> _cue(CountdownCue cue) async {
    if (!cuesEnabled) return;
    try {
      await _playCue?.call(cue);
    } on Exception {
      // Feedback is optional on this device.
    }
  }

  void _syncMotion() {
    if (_foreground &&
        (step == Step.ready || (step == Step.countdown && _automatic))) {
      _motion ??= _orientation?.listen(
        _onMotion,
        onError: (Object _) => _loseStability(),
      );
    } else {
      _stopMotion();
    }
  }

  void _stopMotion() {
    unawaited(_motion?.cancel());
    _motion = null;
    _motionTimeout?.cancel();
    _stableSince = null;
    _lastSample = null;
  }

  void _loseStability() {
    _stableSince = null;
    if (step == Step.countdown && _automatic) cancel();
  }

  void _onMotion(OrientationSample sample) {
    _motionTimeout?.cancel();
    _motionTimeout = Timer(_maxSampleGap, _loseStability);
    final previous = _lastSample;
    _lastSample = sample.timestamp;
    if (previous != null) {
      final elapsed = sample.timestamp.difference(previous);
      if (elapsed.isNegative || elapsed > _maxSampleGap) _loseStability();
    }
    if (!isFaceDown(sample)) {
      _loseStability();
      _needsLift = false;
      return;
    }
    if (_needsLift) return;
    if (_autoDue && _automatic && step == Step.countdown) {
      unawaited(_open());
      return;
    }
    _stableSince ??= sample.timestamp;
    if (sample.timestamp.difference(_stableSince!) >= _stability) {
      _startCountdown(automatic: true);
    }
  }

  void chooseService(MusicService service) {
    if (step != Step.welcome) return;
    _preferred = service;
    notifyListeners();
  }

  void startGame() {
    if (step != Step.welcome) return;
    unawaited(_rememberPreference());
    _show(Step.scanning);
  }

  Future<void> _rememberPreference() async {
    try {
      await _savePreference?.call(_preferred);
    } on Exception {
      // Remembering a choice must not prevent a game from starting.
    }
  }

  // A camera callback can arrive after disposal, even during a new scan.
  ValueChanged<List<String?>> get scan {
    final turn = _turn;
    return (codes) {
      if (turn != _turn || step != Step.scanning || codes.isEmpty) return;
      final links = codes.length == 1
          ? readCardLinks(codes.single ?? '')
          : null;
      if (links == null) {
        _show(Step.rejected);
        return;
      }
      for (final link in links) {
        if (link.service == _preferred) {
          _destination = link.destination;
          _show(Step.ready);
          return;
        }
      }
      _show(Step.mismatch);
    };
  }

  VoidCallback get cameraFailed {
    final turn = _turn;
    return () {
      if (turn == _turn && step == Step.scanning) {
        _turn++;
        _show(Step.cameraUnavailable);
      }
    };
  }

  void startCountdown() => _startCountdown(automatic: false);

  void _startCountdown({required bool automatic}) {
    if (step != Step.ready || !_foreground) return;
    _automatic = automatic;
    _show(Step.countdown);
    unawaited(_requestKeepAwake(true));
    _timer = Timer(delay, () {
      // An automatic attempt needs a fresh face-down sample at expiry.
      if (automatic) {
        _autoDue = true;
      } else {
        unawaited(_open());
      }
    });
    unawaited(_cue(CountdownCue.started));
  }

  void _stopCountdown() {
    if (step != Step.countdown) return;
    _timer?.cancel();
    _autoDue = false;
    unawaited(_requestKeepAwake(false));
  }

  Future<void> _requestKeepAwake(bool enabled) async {
    try {
      await _keepAwake(enabled);
    } on Exception {
      // A platform failure must not interrupt the countdown or handoff.
    }
  }

  void cancel() {
    if (step != Step.countdown) return;
    _stopCountdown();
    _needsLift = true;
    _stableSince = null;
    _show(Step.ready);
    if (_foreground) unawaited(_cue(CountdownCue.cancelled));
  }

  Future<void> _open() async {
    _stopCountdown();
    final destination = _destination!;
    _destination = null;
    final turn = _turn;
    _show(Step.opening);
    // Android may already have launched the destination even on timeout.
    // Consume this turn before dispatch, never retry, and ignore late results.
    _timer = Timer(const Duration(seconds: 8), () => _show(Step.failed));
    bool sent;
    try {
      sent = await _handoff(destination);
    } on Exception {
      sent = false;
    }
    if (turn != _turn || step != Step.opening) return;
    _timer?.cancel();
    _show(sent ? Step.sent : Step.failed);
  }

  void nextCard() {
    if (step != Step.sent &&
        step != Step.rejected &&
        step != Step.mismatch &&
        step != Step.failed) {
      return;
    }
    _turn++;
    _show(Step.scanning);
  }

  void retryCamera() {
    if (step == Step.cameraUnavailable) _show(Step.scanning);
  }

  void _clear() {
    _turn++;
    _timer?.cancel();
    _stopCountdown();
    _destination = null;
    _needsLift = false;
  }

  void end() {
    _clear();
    _show(Step.welcome);
  }

  @override
  void dispose() {
    _clear();
    _stopMotion();
    super.dispose();
  }
}
