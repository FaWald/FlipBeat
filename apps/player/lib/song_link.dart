// Match the complete raw QR payload before any URI normalization. Accept only
// the single-track share format, then discard locale and share attribution.
final _spotifyTrack = RegExp(
  r'^https://open\.spotify\.com/(?:intl-[a-z]{2}/)?track/'
  r'([a-zA-Z0-9]{22})/?(?:\?si=[a-zA-Z0-9_-]{1,128})?$',
);

Uri? spotifySongLink(String code) {
  final match = _spotifyTrack.firstMatch(code);
  if (match == null) return null;
  return Uri.https('open.spotify.com', '/track/${match[1]}');
}
