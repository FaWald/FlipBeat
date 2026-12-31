# FlipBeat · Kurzanleitung / Host guide

[Deutsch](#deutsch) · [English](#english)

## Deutsch

### 1. Studio öffnen und Karten vorbereiten

Öffne den bereitgestellten Studio-Build in einem aktuellen Chromium-Browser (z. B. Chrome oder Edge) über HTTPS oder lokal über `localhost`. Wähle **DE** für Deutsch. Die [Studio-README](../apps/studio/README.md) erklärt den lokalen Start. Du brauchst kein FlipBeat-Konto.

- **Manuell:** Erstelle eine Edition und ergänze pro Karte Titel, Interpret, Erscheinungsjahr und einen vollständigen Spotify- oder Apple-Music-Tracklink. Wenn beide Dienste auf eine Karte sollen, bestätige, dass beide Links zur selben Aufnahme führen.
- **CSV importieren:** Nutze die FlipBeat-Vorlage oder lade eine einzelne deutsche oder englische Exportify-Track-CSV aus einer Playlist oder deinen Lieblingssongs hoch. Entpacke ZIP-Dateien zuerst; CSV-Dateien mit gespeicherten Alben werden nicht unterstützt. Beide Formate verwenden UTF-8 mit Komma oder Semikolon, bis zu 2 MB und 10.000 Zeilen. Prüfe bei Exportify das vorgeschlagene Albumjahr: Die Aufnahme kann früher erstmals veröffentlicht worden sein. Korrigiere ungültige Links, prüfe Duplikate und wähle unvollständige Zeilen ausdrücklich aus, wenn du sie als Entwürfe behalten willst. Speichere eine neue Edition oder lade die geprüfte CSV separat herunter. Studio prüft das Linkformat lokal ohne Verbindung zu Exportify oder Spotify. Du brauchst die Rechte, die importierten Daten zu verwenden. Die [Studio-README](../apps/studio/README.md) nennt die unterstützten Spalten.
- **Sichern und prüfen:** Warte auf die lokale Speicherbestätigung. Lade eine `.flipbeat`-Sicherung herunter und stelle sie bei Bedarf in der Editionsübersicht als unabhängige Kopie wieder her. Wähle in der **Druckprüfung** die Zieldienste. Vervollständige Entwürfe und fehlende Links oder schließe diese Karten von der Druckauswahl aus.

Wähle in der **Druckprüfung** Papier, Kartenmaße und Wendekante. Lade zuerst das Kalibrierblatt herunter und drucke es bei **100 % / tatsächlicher Größe** mit der gewählten Wendekante. Halte es gegen das Licht und prüfe, ob die passenden A/B-Markierungen übereinanderliegen. Lade anschließend das Druck-PDF herunter und scanne zuerst eine repräsentative Karte aus dem Ausdruck. Die [Kalibrier-Checkliste](studio-printing.md) enthält die Prüfschritte.

### 2. Player installieren

- **Android:** Verwende Android ab API 24. Wenn du Zugriff auf einen Test-Build hast, folge der [APK-Anleitung](../apps/player/README.md#android-ci-and-signing). Ein Debug-APK ist ein Test-Build.
- **iPhone:** Nutze für den Entwicklungstest ein autorisiertes Gerät mit iOS 15 oder neuer und folge der [Anleitung für den iPhone-Entwicklungsbuild](../apps/player/README.md#iphone-development-build). TestFlight setzt eine freigegebene Einladung und einen signierten Build voraus.
- Player folgt der App- oder Systemsprache. Erlaube den Kamerazugriff beim ersten Scan. Nach einer Ablehnung wähle **App-Einstellungen öffnen**, erlaube die Kamera, kehre zurück und tippe **Kamera erneut versuchen**. Wenn die Schaltfläche die Einstellungen nicht öffnet, öffne sie über das Betriebssystem.

### 3. Eine Runde spielen

1. Wähle einen Musikdienst und bestätige ihn mit **Spiel starten**. Der Dienst bleibt für dieses Spiel festgelegt.
2. Scanne genau einen QR-Code. Bei einer ungeeigneten Karte oder einem fehlenden Link für deinen Dienst öffnet Player nichts. Fahre mit **Nächste Karte** fort.
3. Lege das Handy mit dem Display nach unten oder tippe **Countdown starten**. Die Wartezeit lässt sich auf eine, zwei oder drei Sekunden einstellen. Hebe das Handy während eines automatisch gestarteten Countdowns an oder tippe **Abbrechen**, um die Karte zu behalten und erneut zu starten.
4. Player öffnet den Track in der Musik-App oder im Browser. Tippe dort bei Bedarf auf **Play**. Steuere und stoppe die Musik dort und kehre manuell zurück. Ist die Übergabe unbestätigt, prüfe die App oder den Browser; Player startet sie nicht erneut.
5. Tippe **Nächste Karte**, wenn wieder gescannt werden soll. **Spiel beenden** löscht die Freigabe und verwirft die aktuelle Karte; die Dienstpräferenz kann für das nächste Spiel erhalten bleiben.

### Datenschutz

Studio speichert Editionen in diesem Browserprofil und für diese Adresse inklusive Port. Das Löschen der Website-Daten oder das Ende einer privaten Browsersitzung kann die Editionen löschen. Eine `.flipbeat`-Sicherung enthält Kartentexte, Links, Gestaltung, Druckeinstellungen und gegebenenfalls das freigegebene Logo. Sie enthält kein Audio, keine Konten und keine Zugangsdaten. Teile sie nur, wenn du die Inhalte weitergeben darfst.

Player nutzt die Kamera zum Scannen und den Bewegungssensor zum Erkennen und Überwachen der Drehung. FlipBeat speichert keine Kamerabilder und keinen Scanverlauf und verwendet kein Tracking. Beim Öffnen erhält die externe Musik-App oder der Browser den Tracklink; beim Abruf gelten die Datenschutzregeln des Dienstes. App, Browser und Sperrbildschirm können die Lösung zeigen.

## English

### 1. Open Studio and prepare cards

Open the provided Studio build in a current Chromium browser (such as Chrome or Edge) over HTTPS or on `localhost`. Select **EN** for English. See the [Studio README](../apps/studio/README.md) for local startup. No FlipBeat account is required.

- **Manual entry:** Create an edition. Give each card a title, artist, release year and full Spotify or Apple Music track link. For a card with both services, confirm that both links point to the same recording.
- **Import CSV:** Use the FlipBeat example or upload an individual English or German Exportify track CSV from a playlist or Liked Songs. Extract ZIPs first; saved-album CSVs are unsupported. Both formats use UTF-8 with commas or semicolons, up to 2 MB and 10,000 rows. For Exportify, check the suggested album year against the recording’s original release year. Correct invalid links, review duplicates, and explicitly select incomplete rows to keep them as drafts. Save a new edition or download the reviewed CSV separately. Studio checks link format locally without contacting Exportify or Spotify. You need the rights to use the imported data. See the [Studio README](../apps/studio/README.md) for accepted columns.
- **Back up and check:** Wait for **Saved locally**. Download a `.flipbeat` backup and use the Library to restore it as an independent copy. Choose target services in **Print review**. Complete drafts and missing links or exclude the affected cards from the print selection.

In **Print review**, choose the paper, card dimensions and binding edge. Download the calibration sheet first and print at **100% / actual size** using the selected binding edge. Hold it up to the light and check that corresponding A/B marks line up. Download the print PDF and scan a representative printed card before printing the entire edition. See the [calibration checklist](studio-printing.md).

### 2. Install Player

- **Android:** Use Android API 24 or later. If a test build is available to you, follow the [APK instructions](../apps/player/README.md#android-ci-and-signing). A debug APK is a test build.
- **iPhone:** For development testing use an authorized device with iOS 15 or later and follow the [iPhone development instructions](../apps/player/README.md#iphone-development-build). TestFlight requires a signed build and an approved invitation.
- Player follows the app or system language. Allow camera access when you first scan. If you deny it, choose **Open app settings**, grant camera access, return and tap **Try camera again**. If the settings button fails, open the app settings from the operating system.

### 3. Play a round

1. Choose one music service and approve it with **Start game**. That service stays fixed for the game.
2. Scan one QR code. A rejected card or a card missing the selected service opens nothing. Tap **Next card** to continue.
3. Put the phone face down or tap **Start countdown**. Choose a one-, two- or three-second delay. Lift during an automatic countdown or tap **Cancel** to keep the scanned card and try again.
4. Player opens the track in the music app or browser. Tap **Play** there if needed. Control and stop playback there, then return manually. If the handoff was unconfirmed, check the app or browser; Player does not retry it.
5. Tap **Next card** to resume scanning. **End game** clears approval and discards the current card; the service preference can be remembered for the next game.

### Privacy

Studio stores editions in this browser profile and origin, including the port. Clearing the site's data or ending a private session can erase them. A `.flipbeat` backup contains card text, links, design, print settings and an optional shareable logo. It contains no audio, accounts or credentials. Share it only if you have permission to share its contents.

Player uses the camera to scan and the motion sensor to detect and monitor a flip. FlipBeat keeps no camera images or scan history and uses no tracking. The external app or browser receives the track link at handoff; the service's privacy terms apply when it loads the track. The app, browser and lock screen can reveal the answer.
