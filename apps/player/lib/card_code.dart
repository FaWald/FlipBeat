import 'song_link.dart';

const draftCardHeader = 'FLIPBEAT-DRAFT-1';
const v1CardHeader = 'FLIPBEAT-V1';
const sharedCardHeader = 'FLIPBEAT-POC';

final _spotifyReference = RegExp(r'^S:([a-zA-Z0-9]{22})$');
final _appleReference = RegExp(r'^A:([a-z]{2}):([0-9]{1,24})$');

List<SongLink>? readCardLinks(String code) {
  if (code.startsWith('$v1CardHeader|') ||
      code.startsWith('$draftCardHeader|')) {
    return _readTrackReferences(code);
  }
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

List<SongLink>? _readTrackReferences(String code) {
  final parts = code.split('|');
  if (parts.length < 2 || parts.length > 3) return null;
  final links = <SongLink>[];
  final spotify = _spotifyReference.firstMatch(parts[1]);
  if (spotify != null && spotify.end == parts[1].length) {
    links.add((
      service: MusicService.spotify,
      destination: Uri.https('open.spotify.com', '/track/${spotify[1]}'),
    ));
    if (parts.length == 2) return links;
  } else if (parts.length != 2) {
    return null;
  }
  final apple = _appleReference.firstMatch(parts.last);
  if (apple == null || apple.end != parts.last.length) return null;
  links.add((
    service: MusicService.appleMusic,
    destination: Uri.https('music.apple.com', '/${apple[1]}/song/${apple[2]}'),
  ));
  return links;
}
