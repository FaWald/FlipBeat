import 'dart:async';

import 'package:flutter/foundation.dart';

import 'song_link.dart';
import 'orientation.dart';

enum Step {
  welcome,
  scanning,
  rejected,
  ready,
  countdown,
  opening,
  sent,
  failed,
}

typedef Handoff = Future<bool> Function(Uri destination);
typedef KeepAwake = Future<void> Function(bool enabled);

class Game extends ChangeNotifier {
  Game(this._handoff, this._keepAwake, this._orientation);

  final Handoff _handoff;
  final KeepAwake _keepAwake;
  final Stream<OrientationSample>? _orientation;
  Step _step = Step.welcome;
  Step get step => _step;
  Uri? _destination;
  Timer? _timer;
  int _turn = 0;
  int _delaySeconds = 2;
  Duration get delay => Duration(seconds: _delaySeconds);
  bool _foreground = true;
  bool _automatic = false;
  StreamSubscription<OrientationSample>? _motion;
  DateTime? _stableSince;
  DateTime? _lastSample;
  Timer? _motionTimeout;
  static const _stability = Duration(milliseconds: 300);
  static const _maxSampleGap = Duration(milliseconds: 150);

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
      return;
    }
    _stableSince ??= sample.timestamp;
    if (sample.timestamp.difference(_stableSince!) >= _stability) {
      _startCountdown(automatic: true);
    }
  }

  void approveSpotify() {
    if (step == Step.welcome) _show(Step.scanning);
  }

  // A camera callback can arrive after disposal, even during a new scan.
  ValueChanged<List<String?>> get scan {
    final turn = _turn;
    return (codes) {
      if (turn != _turn || step != Step.scanning || codes.isEmpty) return;
      _destination = codes.length == 1
          ? spotifySongLink(codes.single ?? '')
          : null;
      _show(_destination == null ? Step.rejected : Step.ready);
    };
  }

  void startCountdown() => _startCountdown(automatic: false);

  void _startCountdown({required bool automatic}) {
    if (step != Step.ready || !_foreground) return;
    _automatic = automatic;
    _show(Step.countdown);
    unawaited(_keepAwake(true));
    _timer = Timer(delay, _open);
  }

  void _stopCountdown() {
    if (step != Step.countdown) return;
    _timer?.cancel();
    unawaited(_keepAwake(false));
  }

  void cancel() {
    if (step != Step.countdown) return;
    _stopCountdown();
    _stableSince = null;
    _show(Step.ready);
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
    if (step != Step.sent && step != Step.rejected && step != Step.failed) {
      return;
    }
    _turn++;
    _show(Step.scanning);
  }

  void _clear() {
    _turn++;
    _timer?.cancel();
    _stopCountdown();
    _destination = null;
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
