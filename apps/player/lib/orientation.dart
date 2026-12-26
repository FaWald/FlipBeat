import 'dart:math' as math;

typedef OrientationSample = ({
  double x,
  double y,
  double z,
  DateTime timestamp,
});

bool isFaceDown(OrientationSample sample) {
  final (:x, :y, :z, timestamp: _) = sample;
  if (!x.isFinite || !y.isFinite || !z.isFinite || z >= 0) return false;
  return math.atan2(math.sqrt(x * x + y * y), -z) <= 25 * math.pi / 180 + 1e-12;
}
