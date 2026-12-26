import 'dart:io';

import 'package:qr/qr.dart';

import 'package:flipbeat_player/song_link.dart';

void main(List<String> args) {
  const example = 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl';
  final link = readSongLink(args.isEmpty ? example : args.single);
  if (link == null) {
    throw ArgumentError('Expected a Spotify or Apple Music track link');
  }
  final image = QrImage(
    QrCode(
      payload: QrPayload.fromString(link.destination.toString()),
      errorCorrectLevel: QrErrorCorrectLevel.medium,
    ),
  );
  final n = image.moduleCount;
  final dots = StringBuffer();
  for (var y = 0; y < n; y++) {
    for (var x = 0; x < n; x++) {
      if (image.isDark(y, x)) dots.write('M$x $y h1v1h-1z');
    }
  }
  final filename = link.service == MusicService.spotify
      ? 'spotify-card.svg'
      : 'apple-music-card.svg';
  File(filename).writeAsStringSync('''
<svg xmlns="http://www.w3.org/2000/svg" width="65mm" height="65mm" viewBox="-6 -6 ${n + 12} ${n + 12}">
  <rect x="-6" y="-6" width="${n + 12}" height="${n + 12}" fill="white" stroke="gray" stroke-width=".2"/>
  <path shape-rendering="crispEdges" d="$dots"/>
</svg>
''');
}
