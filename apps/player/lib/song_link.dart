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

final _appleTrack = RegExp(
  r'^https://music\.apple\.com/([a-z]{2})/(album|song)/'
  r'([a-zA-Z0-9._~%!-]+)/([0-9]{1,24})/?(?:\?([a-zA-Z0-9._~%=&+\-]{1,512}))?$',
);
final _appleId = RegExp(r'^[0-9]{1,24}$');
final _invalidSlug = RegExp(r'[/\\\x00-\x1f\x7f]');

SongLink? readSongLink(String code) {
  final spotify = spotifySongLink(code);
  if (spotify != null) {
    return (service: MusicService.spotify, destination: spotify);
  }
  final match = _appleTrack.firstMatch(code);
  if (match == null) return null;
  final url = Uri.tryParse(code);
  if (url == null) return null;
  try {
    final slug = Uri.decodeComponent(match[3]!);
    if (slug == '.' || slug == '..' || _invalidSlug.hasMatch(slug)) return null;
    final selected = url.queryParametersAll['i'] ?? const [];
    final album = match[2] == 'album';
    if (album &&
        (selected.length != 1 || !_appleId.hasMatch(selected.single))) {
      return null;
    }
    if (!album && selected.isNotEmpty) return null;
    return (
      service: MusicService.appleMusic,
      destination: Uri(
        scheme: 'https',
        host: 'music.apple.com',
        pathSegments: [match[1]!, match[2]!, slug, match[4]!],
        queryParameters: album ? {'i': selected.single} : null,
      ),
    );
  } on FormatException {
    return null;
  } on ArgumentError {
    return null;
  }
}

enum MusicService {
  spotify('Spotify'),
  appleMusic('Apple Music');

  const MusicService(this.label);
  final String label;
}

typedef SongLink = ({MusicService service, Uri destination});

const sharedCardHeader = 'FLIPBEAT-POC';

List<SongLink>? readCardLinks(String code) {
  if (!code.startsWith('$sharedCardHeader\n')) {
    final link = readSongLink(code);
    return link == null ? null : [link];
  }
  final lines = code.split('\n');
  if (lines.length != 3) return null;
  final first = readSongLink(lines[1]);
  final second = readSongLink(lines[2]);
  if (first == null || second == null || first.service == second.service) {
    return null;
  }
  return [first, second];
}
