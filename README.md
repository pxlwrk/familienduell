<div align="center">

# Familienduell

**Das Quiz-Klassiker-Erlebnis für eure Feier: Regie auf dem Smartphone, Board am Beamer.**

![Das Board im Look der TV-Show](docs/img/board-spiel.webp)

</div>

Zwei Teams raten, was 100 Leute gesagt haben. Eine Person führt als Spielleitung durch den Abend und steuert alles bequem vom Smartphone, Tablet oder Laptop. Der Beamer zeigt das Board im Stil der TV-Show: gelbe Leuchtleisten, Stahlrahmen, ein Röhrenbildschirm mit Scanlines und das große rote X, wenn eine Antwort danebenliegt.

Diese Version ist die Weiterentwicklung des liebevoll gebauten Kill-Meetings-Familienduells (eine einzelne HTML-Datei für die Buchparty zu *Kill Meetings*). Alles, was das Original konnte, ist geblieben. Dazu kommen eine direkte Verbindung zwischen Handy und Beamer-Laptop per WebRTC, ein Fragen-Editor und alle Punkte, die im alten README noch offen waren. **Komplett kostenlos:** keine Datenbank, kein Konto, keine Zugangsschlüssel.

## Auf einen Blick

| | |
|---|---|
| 🎬 **Board wie im Fernsehen** | Originalgetreues Retro-Design, Schreibmaschinen-Aufdecken, rote X-Einblendung, Titel- und Siegerbildschirm. Passt sich jedem Beamer an (16:9 und 4:3). |
| 📱 **Regie auf dem Handy** | QR-Code scannen und steuern. Die Geräte verbinden sich direkt per WebRTC. Mehrere Regie-Geräte gleichzeitig möglich. |
| 🔊 **Original-Sounds** | Intro, Ding, Buzzer, Punkte, Sieger. Per Upload im Browser oder als Datei auf dem Server, sonst Ersatztöne. |
| ✍️ **Eigene Fragen** | Fragen-Editor mit Vorschau, beliebig viele Kataloge, Import und Export als JSON (auch das alte `fragen.json`). |
| ↶ **Rückgängig** | Jede Aktion lässt sich zurücknehmen, auch falsch vergebene Punkte. |
| 🏠 **Lokaler Modus** | Regie und Board in zwei Fenstern auf einem Laptop, ganz ohne Verbindung zwischen Geräten. |

## Schnellstart

**1. Auf Vercel veröffentlichen**

Importiere dieses Repository in Vercel (*Add New → Project*) oder nutze den Button:

[![Mit Vercel veröffentlichen](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fpxlwrk%2Ffamilienduell)

Das war es schon. Es gibt keine Datenbank einzurichten und keine Umgebungsvariablen zu setzen. Die App ist eine rein statische Seite, die im kostenlosen Hobby-Tarif von Vercel läuft.

**2. Spielen**

Seite öffnen und „Spiel anlegen“. Am Laptop am Beamer den sechsstelligen Raumcode unter „Spiel beitreten“ eingeben (oder in der Regie „Geräte verbinden“ nutzen) und einmal auf „Beamer bereit?“ klicken, damit Ton und Vollbild freigeschaltet sind. Sobald die Regie „Mit Board verbunden“ zeigt, kann es losgehen. Viel Spaß!

Die ausführliche Schritt-für-Schritt-Anleitung findest du in [docs/deployment.md](docs/deployment.md).

## Lokal ausprobieren

```bash
npm install
```

```bash
npm run dev
```

Dann <http://localhost:3000> öffnen. Es wird nichts weiter benötigt.

## Dokumentation

| Seite | Inhalt |
|---|---|
| [Spielanleitung](docs/spielanleitung.md) | Ablauf eines Spieleabends, Klauen, Multiplikator, Tastaturkürzel, Checkliste und Hilfe bei Problemen |
| [Fragen und Kataloge](docs/fragen.md) | Fragen-Editor, Dateiformat, Import und Tipps für eine gute Umfrage |
| [Sounds](docs/sounds.md) | Welche Datei wann erklingt und wie die Sounds auf das Board-Gerät kommen |
| [Deployment](docs/deployment.md) | Vercel, optionale Einstellungen für schwierige Netze, Kosten, Betrieb ohne Internet |
| [Architektur](docs/architektur.md) | Aufbau, Datenfluss, Spielzustand, Sicherheit und Tests |

## Einblicke

<table>
<tr>
<td width="50%"><img src="docs/img/regie.webp" alt="Regie am Laptop"><br><sub>Regie am Laptop mit Live-Vorschau des Boards</sub></td>
<td width="50%"><img src="docs/img/startseite.webp" alt="Startseite"><br><sub>Startseite: Spiel anlegen, beitreten oder lokal spielen</sub></td>
</tr>
<tr>
<td><img src="docs/img/board-fehler.webp" alt="Board mit großem X"><br><sub>Daneben! Das große X erscheint am Board</sub></td>
<td><img src="docs/img/fragen-editor.webp" alt="Fragen-Editor"><br><sub>Fragen-Editor mit Prüfung und Vorschau</sub></td>
</tr>
</table>

## Technik in Kürze

Next.js 15 (App Router) mit React 19 und TypeScript als statische Seite. Regie und Board verbinden sich per WebRTC ([PeerJS](https://peerjs.com)) direkt miteinander, das Board ist dabei die Zentrale und merkt sich den Spielstand. Web Audio spielt die Sounds. Die Spiellogik ist eine reine Funktion in [`lib/game.ts`](lib/game.ts) und mit Vitest getestet.

```bash
npm test
```

## Lizenzen und Dank

- Schriften: [Anton](public/fonts/LICENSES/Anton-OFL.txt) und [VT323](public/fonts/LICENSES/VT323-OFL.txt) unter der SIL Open Font License 1.1.
- Die Sounds stammen aus der TV-Sendung und sind deshalb nicht Teil des Repositorys (siehe [docs/sounds.md](docs/sounds.md)).
- Die Beispielfragen stammen aus der Umfrage zum Buch *Kill Meetings* von Lutz Hüser und David Hillmer (Murmann Verlag). Herzlichen Dank an alle, die mitgemacht haben.
- Familienduell ist ein Format des Fernsehens. Dieses Projekt ist ein privater, nicht kommerzieller Nachbau für Feste und Feiern und steht in keiner Verbindung zu den Rechteinhabern.
- Lizenz für den Code: noch festzulegen.
