# FlipBeat Studio mit ISPConfig bereitstellen

**Empfohlen:** Eine eigene ISPConfig-Website unter einer HTTPS-Subdomain, zum Beispiel `https://studio.example.com/`. Der aktuelle Studio-Build erwartet den Stamm der Website; für einen Unterpfad wie `example.com/studio/` müssten zuerst die Asset-Pfade angepasst werden. Studio besteht aus statischen Dateien. Auf dem Webserver sind weder Docker noch Node.js, PHP oder eine Datenbank erforderlich.

## 1. Website und HTTPS einrichten

1. Lege den DNS-Eintrag für die Subdomain an und lasse ihn auf den ISPConfig-Server zeigen.
2. Lege die Subdomain in ISPConfig unter **Sites → Website → Add new website** als eigene Website an. Wähle die gewünschte Subdomain als Domain und normalerweise **Auto subdomain: none**. PHP und CGI können aus bleiben.
3. Aktiviere **SSL** und **Let's Encrypt** oder hinterlege ein gültiges Zertifikat. Aktiviere nach erfolgreicher Ausstellung die Weiterleitung von HTTP auf HTTPS. Prüfe die endgültige Adresse im Browser: Auf einem entfernten Server braucht Studio HTTPS für seinen sicheren Browser-Kontext.

## 2. Web-Build hochladen

Verwende ein freigegebenes `studio-web-<commit>`-Artefakt oder erstelle den Build lokal mit Node.js 24:

```sh
cd apps/studio
npm ci
npm run build
```

Übertrage den **Inhalt** von `apps/studio/dist/` beziehungsweise des entpackten Web-Artefakts per SFTP in das Verzeichnis `web/` der ISPConfig-Website. `index.html` muss direkt unter `web/` liegen. Lade `assets/`, `mark.svg`, `LICENSE` und `third-party-notices/` mit hoch. Entferne eine vorhandene ISPConfig-Platzhalterdatei am Einstiegspunkt, falls sie die Studio-Startseite ersetzt. Für diese statische Website brauchst du keine Weiterleitung aller Pfade auf `index.html`.

## 3. JavaScript-Typ für den PDF-Worker prüfen

Studio lädt bei der PDF-Prüfung eine Datei wie `assets/pdf.worker.min-<hash>.mjs`. Sie muss mit HTTP `200` und einem JavaScript-MIME-Typ (`application/javascript` oder `text/javascript`) ausgeliefert werden. Prüfe beim ersten PDF-Export im Netzwerk-Tab des Browsers die tatsächliche Anfrage. Wenn der Typ bereits stimmt, ist keine zusätzliche Serverkonfiguration nötig.

**Apache:** Falls der Typ fehlt, ergänze unter **Options → Apache Directives**:

```apache
AddType application/javascript .mjs
```

Alternativ geht dieselbe Zeile in `web/.htaccess`, sofern für diese Website `FileInfo`-Overrides erlaubt sind. Verwende nur eine der beiden Varianten.

**nginx:** Falls der Typ fehlt, ergänze in den **nginx Directives** der Website:

```nginx
location ~ ^/assets/[^/]+\.mjs$ {
    types { application/javascript mjs; }
    try_files $uri =404;
}
```

Wenn der Hoster eigene Direktiven nicht zulässt oder bereits eine Regel für `/assets/` hat, lass die `.mjs`-Zuordnung dort ergänzen. `apps/studio/nginx.conf` ist die vollständige Konfiguration des Docker-Images; übernimm für ISPConfig nur die benötigte Direktive, nicht den gesamten `server`-Block.

## 4. Veröffentlichung prüfen und aktualisieren

1. Öffne die HTTPS-Adresse. Prüfe, dass das Studio-Logo lädt. Lege eine Testedition mit einem Entwurf an, warte auf **Lokal gespeichert**, lade die Seite neu und öffne die Edition erneut.
2. Ergänze eine vollständige Testkarte mit einem zulässigen Tracklink. Öffne die **Druckprüfung**, lade ein Druck-PDF herunter und prüfe, dass der PDF-Worker erfolgreich geladen wird. So prüfst du auch den Teil, der bei einem falschen `.mjs`-MIME-Typ ausfallen würde.
3. Bei einem Update lade zuerst die neuen Assets und zuletzt `index.html` hoch. Halte die vorherige vollständige Version für einen Rollback bereit, einschließlich ihrer gehashten Assets. Lass `index.html` nach Möglichkeit nachvalidieren, statt sie dauerhaft im Browser- oder Proxy-Cache zu halten. Nach einem Rollback wiederhole die kurze Prüfung.

Editionen liegen im Browserprofil und sind an die Origin gebunden. Wenn du später Domain, Protokoll oder Port wechselst, sichere die Editionen vorher als `.flipbeat` und importiere sie an der neuen Adresse.
