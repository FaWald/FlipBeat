import 'dart:io';

import 'package:qr/qr.dart';

import 'package:flipbeat_player/card_code.dart';
import 'package:flipbeat_player/song_link.dart';

void main(List<String> args) {
  const spotify = 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl';
  const apple = 'https://music.apple.com/us/song/cut-to-the-feeling/1445304939';
  if (args.length == 1 && (args.single == '--draft' || args.single == '--v1')) {
    final draft = args.single == '--draft';
    final header = draft ? draftCardHeader : v1CardHeader;
    const spotifyRef = 'S:11dFghVXANMlKmJXsNCbNl';
    const appleRef = 'A:us:1445304939';
    final cards = {
      'spotify': '$header|$spotifyRef',
      'apple-music': '$header|$appleRef',
      'shared': '$header|$spotifyRef|$appleRef',
    };
    for (final entry in cards.entries) {
      final prefix = draft ? 'draft' : 'v1';
      writeQr(
        '$prefix-${entry.key}-card.svg',
        entry.value,
        draft: draft,
        studioSize: !draft,
      );
    }
    return;
  }
  final shared = args.isNotEmpty && args.first == '--shared';
  final payload = switch (args) {
    [] => spotify,
    ['--shared'] => '$sharedCardHeader\n$spotify\n$apple',
    ['--shared', final first, final second] =>
      '$sharedCardHeader\n$first\n$second',
    [final single] => single,
    _ => throw ArgumentError(
      'Expected one track link, --shared [Spotify link Apple Music link], --draft, or --v1',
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
  final filename = shared
      ? 'shared-poc-card.svg'
      : switch (links.single.service) {
          MusicService.spotify => 'spotify-card.svg',
          MusicService.appleMusic => 'apple-music-card.svg',
        };
  writeQr(filename, code);
}

void writeQr(
  String filename,
  String code, {
  bool draft = false,
  bool studioSize = false,
}) {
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
  final label = draft
      ? '<text x="${n / 2}" y="${n + 5}" text-anchor="middle" font-family="sans-serif" font-size="1.4">FLIPBEAT DRAFT 1</text>'
      : '';
  if (studioSize) {
    const outer = 36.4;
    final scale = outer / (n + 8);
    final offset = (65 - outer) / 2;
    File(filename).writeAsStringSync('''
<svg xmlns="http://www.w3.org/2000/svg" width="65mm" height="65mm" viewBox="0 0 65 65">
  <rect x=".1" y=".1" width="64.8" height="64.8" fill="white" stroke="gray" stroke-width=".2"/>
  <path transform="translate(${offset + 4 * scale} ${offset + 4 * scale}) scale($scale)" shape-rendering="crispEdges" d="$dots"/>
</svg>
''');
    return;
  }
  File(filename).writeAsStringSync('''
<svg xmlns="http://www.w3.org/2000/svg" width="65mm" height="65mm" viewBox="-6 -6 ${n + 12} ${n + 12}">
  <rect x="-6" y="-6" width="${n + 12}" height="${n + 12}" fill="white" stroke="gray" stroke-width=".2"/>
  <path shape-rendering="crispEdges" d="$dots"/>
  $label
</svg>
''');
  if (draft) stdout.writeln('$filename: $n × $n QR modules, 65 mm card');
}
