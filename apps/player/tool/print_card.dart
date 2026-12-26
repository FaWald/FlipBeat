import 'dart:io';

import 'package:qr/qr.dart';

import 'package:flipbeat_player/song_link.dart';

void main(List<String> args) {
  const spotify = 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl';
  const apple = 'https://music.apple.com/us/song/cut-to-the-feeling/1445304939';
  final shared = args.isNotEmpty && args.first == '--shared';
  final payload = switch (args) {
    [] => spotify,
    ['--shared'] => '$sharedCardHeader\n$spotify\n$apple',
    ['--shared', final first, final second] =>
      '$sharedCardHeader\n$first\n$second',
    [final single] => single,
    _ => throw ArgumentError(
      'Expected one track link or --shared [Spotify link Apple Music link]',
    ),
  };
  final links = readCardLinks(payload);
  if (links == null || links.length != (shared ? 2 : 1)) {
    throw ArgumentError('Expected one track link per service');
  }
  final destinations = links.map((link) => link.destination.toString());
  final code = shared
      ? [sharedCardHeader, ...destinations].join('\n')
      : destinations.single;
  final image = QrImage(
    QrCode(
      payload: QrPayload.fromString(code),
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
  final filename = shared
      ? 'shared-poc-card.svg'
      : switch (links.single.service) {
          MusicService.spotify => 'spotify-card.svg',
          MusicService.appleMusic => 'apple-music-card.svg',
        };
  File(filename).writeAsStringSync('''
<svg xmlns="http://www.w3.org/2000/svg" width="65mm" height="65mm" viewBox="-6 -6 ${n + 12} ${n + 12}">
  <rect x="-6" y="-6" width="${n + 12}" height="${n + 12}" fill="white" stroke="gray" stroke-width=".2"/>
  <path shape-rendering="crispEdges" d="$dots"/>
</svg>
''');
}
