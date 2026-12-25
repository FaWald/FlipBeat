import 'dart:async';

import 'package:flutter/foundation.dart';

import 'song_link.dart';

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
  Game(this._handoff, this._keepAwake);

  final Handoff _handoff;
  final KeepAwake _keepAwake;
  Step _step = Step.welcome;
  Step get step => _step;
  Uri? _destination;
  Timer? _timer;
  int _turn = 0;
  static const delay = Duration(seconds: 2);

  void _show(Step next) {
    _step = next;
    notifyListeners();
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

  void startCountdown() {
    if (step != Step.ready) return;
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
    super.dispose();
  }
}
