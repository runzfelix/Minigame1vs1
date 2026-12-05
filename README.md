# Neon Arena

Fullscreen 1v1-Arcade mit Twitch-Lobby, persistenten Spielerprofilen und Admin-Konsole.

## Lokal

Node.js **22.13 bis 24.x** verwenden. Render wird in der Anleitung auf Node 24 festgelegt.

```sh
npm install
cp .env.example .env
npm start
```

In `.env` mindestens ein starkes `ADMIN_TOKEN` und ein zufälliges `SETTINGS_ENCRYPTION_KEY` setzen. Das Twitch-Konto und die Musikliste können anschließend in der Admin-Konsole eingetragen werden. Die App ist unter `http://localhost:3000` erreichbar.

Spielerprofile werden ohne Passwort als lokale Arena-Identität angelegt. Ein zufälliges, gehasht gespeichertes Sitzungstoken bindet das Profil an den Browser; Name, Elo, Siege, Punkte und Spielstatistiken bleiben in SQLite erhalten. Das Sitzungstoken nicht aus dem Browser-Speicher löschen, wenn das Profil weiterverwendet werden soll.

## Render

- **Build:** `npm install`
- **Start:** `npm start`
- **Healthcheck:** `/healthz`
- **Persistent Disk:** unter `/var/data` mounten und `DATA_DIR=/var/data` setzen
- **Environment:** `ADMIN_TOKEN`, `SETTINGS_ENCRYPTION_KEY`, optional `PUBLIC_URL`

Die Datenbank enthält Profile und Spielstatistiken. Twitch-OAuth wird AES-256-GCM-verschlüsselt gespeichert; dafür muss `SETTINGS_ENCRYPTION_KEY` stabil und geheim bleiben. Ohne Render Persistent Disk sind lokale SQLite-Daten bei einem Neustart/Deploy nicht dauerhaft.

Im Admin-Menü einen Twitch-Kanal und ein OAuth-Token im Format `oauth:…` eintragen. Das Token wird dem Browser nach dem Speichern nicht zurückgegeben. Mit **LIVE STARTEN** wird der Link zur aktuellen Lobby im Chat gepostet; am Matchende rotiert die Lobby. `!bot` oder **BOT HINZUFÜGEN** setzt einen Bot als Gegner in die wartende Lobby. Der Lobby-Ersteller wählt FIRST TO 1–20 und startet anschließend das Match.

YouTube-Video-Links können als Musikrotation gespeichert werden. Die Wiedergabe startet nach dem Öffnen des Players, da Browser Audio-Autoplay ohne Nutzerinteraktion blockieren. Nur Inhalte mit passenden Streaming-Rechten verwenden.

## Entwicklung / Tests

```sh
npm test
```

`public/games/game01.js` bis `game50.js` enthalten jeweils eigene Zustände, Schrittregeln und Bot-Entscheidungen. Die gemeinsame `engine.js` stellt nur sichere Eingabe-/Physik-Helfer bereit; die Module implementieren unter anderem Puck- und Ballphysik, Projektiltreffer, Timingfenster, Ausweich- und Balanceaufgaben, Sequenz-/Gedächtnisregeln sowie eigenständige Brett- und Kampfregeln. Der Canvas zeichnet die jeweiligen Spielobjekte aus dem übertragenen Zustand; Match-Lobby und Rundenauswertung verwenden weiterhin `createState(round)`, `step(state, inputs, dt)` und `progress`.
