<div align="center">

# Familienduell

**Das Quiz-Klassiker-Erlebnis für eure Feier: Regie auf dem Smartphone, Board am Beamer.**

![Das Board im Look der TV-Show](docs/img/board-spiel.webp)

</div>

Zwei Teams raten, was 100 Leute gesagt haben. Eine Person führt als Spielleitung durch den Abend und steuert alles bequem vom Smartphone, Tablet oder Laptop. Der Beamer zeigt das Board im Stil der TV-Show: gelbe Leuchtleisten, Stahlrahmen, ein Röhrenbildschirm mit Scanlines und das große rote X, wenn eine Antwort danebenliegt.

Diese Version ist die Weiterentwicklung des liebevoll gebauten Kill-Meetings-Familienduells (eine einzelne HTML-Datei für die Buchparty zu *Kill Meetings*). Alles, was das Original konnte, ist geblieben. Dazu kommen echte Geräteverbindung über das Internet, ein Fragen-Editor und alle Punkte, die im alten README noch offen waren.

## Auf einen Blick

| | |
|---|---|
| 🎬 **Board wie im Fernsehen** | Originalgetreues Retro-Design, Schreibmaschinen-Aufdecken, rote X-Einblendung, Titel- und Siegerbildschirm. Passt sich jedem Beamer an (16:9 und 4:3). |
| 📱 **Regie auf dem Handy** | Raumcode oder QR-Code scannen und steuern. Mehrere Regie-Geräte gleichzeitig möglich. |
| 🔊 **Original-Sounds** | Intro, Ding, Buzzer, Punkte, Sieger. Per Upload im Browser oder als Datei auf dem Server, sonst Ersatztöne. |
| ✍️ **Eigene Fragen** | Fragen-Editor mit Vorschau, beliebig viele Kataloge, Import und Export als JSON (auch das alte `fragen.json`). |
| ↶ **Rückgängig** | Jede Aktion lässt sich zurücknehmen, auch falsch vergebene Punkte. |
| 🏠 **Lokaler Modus** | Regie und Board in zwei Fenstern auf einem Laptop, ganz ohne Datenbank. |

## Schnellstart

**1. Auf Vercel veröffentlichen**

Importiere dieses Repository in Vercel (*Add New → Project*) oder nutze den Button:

[![Mit Vercel veröffentlichen](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fpxlwrk%2Ffamilienduell)

**2. Upstash Redis verbinden**

Im Vercel-Projekt unter *Storage* (Marketplace) **Upstash for Redis** hinzufügen und mit dem Projekt verbinden. Die nötigen Umgebungsvariablen setzt Vercel automatisch. Danach einmal neu deployen. Das kostenlose Kontingent reicht für viele Spieleabende.

**3. Spielen**

Seite öffnen, „Spiel anlegen“, im Laptop am Beamer den Raumcode unter „Spiel beitreten“ eingeben (oder in der Regie „Geräte verbinden“ nutzen). Einmal auf „Beamer bereit?“ klicken, damit Ton und Vollbild freigeschaltet sind. Viel Spaß!

Die ausführliche Schritt-für-Schritt-Anleitung findest du in [docs/deployment.md](docs/deployment.md).

## Lokal ausprobieren

```bash
npm install
```

```bash
npm run dev
```

Dann <http://localhost:3000> öffnen. Ohne Redis-Zugangsdaten speichert die App die Räume im Arbeitsspeicher. Das genügt völlig zum Ausprobieren und für den lokalen Modus.

## Dokumentation

| Seite | Inhalt |
|---|---|
| [Spielanleitung](docs/spielanleitung.md) | Ablauf eines Spieleabends, Klauen, Multiplikator, Tastaturkürzel, Checkliste und Hilfe bei Problemen |
| [Fragen und Kataloge](docs/fragen.md) | Fragen-Editor, Dateiformat, Import und Tipps für eine gute Umfrage |
| [Sounds](docs/sounds.md) | Welche Datei wann erklingt und wie die Sounds auf das Board-Gerät kommen |
| [Deployment](docs/deployment.md) | Vercel, Upstash Redis, Umgebungsvariablen, Kosten, lokaler Betrieb |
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

Next.js 15 (App Router) mit React 19 und TypeScript, Upstash Redis als Spielstand-Speicher, Server-Sent Events für die Live-Aktualisierung, Web Audio für die Sounds. Die Spiellogik ist eine reine Funktion in [`lib/game.ts`](lib/game.ts) und mit Vitest getestet.

```bash
npm test
```

## Lizenzen und Dank

- Schriften: [Anton](public/fonts/LICENSES/Anton-OFL.txt) und [VT323](public/fonts/LICENSES/VT323-OFL.txt) unter der SIL Open Font License 1.1.
- Die Sounds stammen aus der TV-Sendung und sind deshalb nicht Teil des Repositorys (siehe [docs/sounds.md](docs/sounds.md)).
- Die Beispielfragen stammen aus der Umfrage zum Buch *Kill Meetings* von Lutz Hüser und David Hillmer (Murmann Verlag). Herzlichen Dank an alle, die mitgemacht haben.
- Familienduell ist ein Format des Fernsehens. Dieses Projekt ist ein privater, nicht kommerzieller Nachbau für Feste und Feiern und steht in keiner Verbindung zu den Rechteinhabern.
- Lizenz für den Code: noch festzulegen.
