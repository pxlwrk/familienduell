# Architektur

Ein Blick unter die Haube für alle, die das Familienduell erweitern oder verstehen möchten.

[← Zurück zur Übersicht](../README.md)

## Überblick

```mermaid
flowchart LR
  subgraph Geräte
    R1[Regie<br/>Smartphone]
    R2[Regie<br/>Laptop]
    B[Board<br/>Beamer-Laptop]
  end
  subgraph Vercel
    API["/api/room/…<br/>PUT, GET"]
    SSE["/api/room/…/stream<br/>Server-Sent Events"]
    P["/api/room/…/presence"]
  end
  DB[(Upstash Redis)]

  R1 -- "neuer Spielstand (PUT)" --> API
  R2 -- "neuer Spielstand (PUT)" --> API
  API --> DB
  SSE -- "pollt Versionsnummer" --> DB
  SSE -- "Spielstand bei Änderung" --> B
  SSE -- "Spielstand bei Änderung" --> R1
  SSE -- "Spielstand bei Änderung" --> R2
  B -- "Herzschlag alle 5 s" --> P
  P --> DB
  R1 -. "Board-Status abfragen" .-> P
```

Das Prinzip stammt aus der ersten Version: **Nur die Regie verändert den Spielstand, das Board rendert ihn nur und spielt die Sounds ab.** Neu ist der Transportweg über einen kleinen Server mit Redis statt der Datenbank von claude.ai.

## Verzeichnisse

```
app/
  page.tsx, StartClient.tsx        Startseite
  regie/[room]/RegieClient.tsx     Regie
  board/[room]/BoardClient.tsx     Board-Seite: Verbindung, Sounds, Vollbild, Wake Lock
  fragen/EditorClient.tsx          Fragen-Editor
  sounds/SoundsClient.tsx          Soundverwaltung
  api/room/…                       API-Routen (Raum anlegen, Stand lesen und schreiben, Stream, Präsenz)
  api/health/route.ts              Zeigt, ob Redis verbunden ist
  *.css                            Styles; board.css enthält das TV-Design
components/
  Board.tsx                        Das Board als reine Darstellung des Spielstands
  useFit.ts                        Verkleinert Text, bis er passt (lange Teamnamen)
  ui.tsx                           Bestätigungsdialog und Hinweise
lib/
  game.ts                          Spiellogik als reine Funktionen
  types.ts                         Datentypen
  catalogs.ts                      Beispielkatalog, Import, Prüfung
  store.ts                         Speicher: Upstash Redis oder Arbeitsspeicher
  sync.ts                          Verbindung im Browser: Stream, Schreiben, lokaler Modus
  sounds.ts                        Laden und Abspielen der Sounds, Ersatztöne
  library.ts                       Kataloge im Browser speichern
tests/game.test.ts                 Tests der Spiellogik
```

## Der Spielstand

Der gesamte Zustand eines Raums ist ein einziges JSON-Objekt (`GameState` in [`lib/types.ts`](../lib/types.ts)):

| Feld | Bedeutung |
|---|---|
| `v` | Versionsnummer, steigt mit jeder Änderung |
| `catalog` | Der aktive Fragenkatalog (das Board braucht keine eigene Fragenquelle) |
| `teams` | Zwei Teams mit Name und Punkten |
| `screen` | `title`, `game` oder `win` |
| `round`, `mult` | Aktuelle Runde und Multiplikator |
| `rev` | Aufgedeckte Antworten: `s` mit Punkten, `v` nur gezeigt |
| `strikes`, `steal` | Anzahl X und ob gerade geklaut wird |
| `pot`, `banked`, `bankedPts`, `bankedTo` | Rundentopf und Vergabe |
| `showQ` | Frage sichtbar |
| `intro` | Intro läuft seit |
| `seq`, `events` | Ereigniszähler und die letzten Ereignisse (Sounds, X, Intro) |

### Aktionen

Alle Änderungen laufen über `apply(state, action)` in [`lib/game.ts`](../lib/game.ts). Die Funktion ist rein: Sie verändert nichts, sondern liefert einen neuen Zustand mit erhöhter Version. Dadurch ist die Logik leicht zu testen, und **Rückgängig** ist einfach ein früherer Zustand, den `restore()` mit neuer Version und unverändertem Ereigniszähler zurückbringt.

### Ereignisse statt Zeitstempel

Sounds und X-Einblendungen sind Ereignisse mit fortlaufender Nummer (`seq`). Das Board merkt sich beim ersten Empfang die aktuelle Nummer und spielt danach nur Ereignisse mit höherer Nummer ab. So erklingt jeder Sound genau einmal, unabhängig von Uhrzeiten oder Verzögerungen. Auch nach einem Rückgängig läuft der Zähler weiter, damit keine alten Sounds erneut starten.

## Synchronisation

- **Schreiben:** Die Regie berechnet den neuen Zustand lokal und sendet ihn per `PUT /api/room/CODE` mit dem Header `x-admin-key`. Es läuft immer höchstens eine Anfrage gleichzeitig, danach wird nur der neueste Stand nachgeschickt.
- **Konflikte:** Der Server nimmt nur Stände mit höherer Version an. Ist ein anderes Regie-Gerät schneller, antwortet er mit `409` und dem aktuellen Stand, den die Regie übernimmt.
- **Lesen:** Board und Regie öffnen `GET /api/room/CODE/stream`. Der Stream fragt alle 350 ms die Versionsnummer in Redis ab und schickt den vollen Stand nur bei Änderungen. Nach rund 50 Sekunden endet die Verbindung, der Browser verbindet sich automatisch neu (`retry: 500`). Fällt der Stream ganz aus, wechselt der Client auf einfache Abfragen.
- **Präsenz:** Das Board meldet alle fünf Sekunden, ob es online ist, ob der Ton freigeschaltet ist und woher die Sounds kommen. Die Regie zeigt das oben an.
- **Lokaler Modus:** Für den Raum `LOKAL` laufen Stand und Präsenz über `BroadcastChannel` und `localStorage` zwischen Fenstern desselben Browsers, ganz ohne Server.

## Sicherheit

- Beim Anlegen erzeugt der Server einen zufälligen **Regie-Schlüssel** (UUID). Nur wer ihn kennt, darf den Stand verändern. Er liegt im `localStorage` der Regie und wird über den QR-Code „Regie“ weitergegeben. Aus der Adresszeile wird er sofort entfernt.
- Board und Präsenz sind ohne Schlüssel lesbar, damit das Board nur den Raumcode braucht.
- Eingehende Stände werden auf Form und Größe (300 KB) geprüft.
- Raumcodes bestehen aus vier Zeichen ohne verwechselbare Zeichen wie `0`, `O`, `1` oder `I`.

## Das Board

[`components/Board.tsx`](../components/Board.tsx) zeichnet eine feste Bühne von 1920 × 1080 Pixeln und skaliert sie per `transform` auf den verfügbaren Platz. So sieht das Board auf jedem Beamer gleich aus, bei 4:3 mit schwarzem Rand oben und unten. Alle Maße in [`app/board.css`](../app/board.css) stammen aus dem Original und wurden von `vh`/`vw` in feste Pixel umgerechnet. Dieselbe Komponente dient auch als Vorschau in Regie, Editor und Startseite.

## Tests

```bash
npm test
```

Die Tests in [`tests/game.test.ts`](../tests/game.test.ts) prüfen unter anderem Aufdecken mit Multiplikator, Rest aufdecken ohne Punkte, drei X mit anschließendem Klau-X, einmalige Punktevergabe, Neuberechnung beim Multiplikatorwechsel, Rückgängig und den Import des alten Formats.

## Was aus den offenen Punkten der ersten Version wurde

| Offener Punkt | Lösung |
|---|---|
| Rundenwechsel löscht die laufende Runde ohne Rückfrage | Bestätigungsdialog, wenn noch Punkte im Topf liegen |
| Kein Rückgängig | Verlauf der letzten 30 Aktionen, Taste `Z` |
| Sounds bleiben bei abweichenden Uhren aus | Fortlaufender Ereigniszähler statt Zeitstempel |
| Regie sieht nicht, ob der Beamer online ist | Herzschlag des Boards mit Ton- und Soundstatus |
| Klauen zeigt drei X statt einem | Klau-Modus nach drei X, danach ein einzelnes X |
| Lange Teamnamen werden abgeschnitten | Feste Bühne und automatische Schriftverkleinerung |
| Bildschirmschoner | Wake Lock API am Board |
| Board zeigt kurz einen alten Stand | Neutraler Ladebildschirm, bis der Live-Stand da ist |
| Ansicht bleibt dauerhaft gespeichert | Die Rolle ergibt sich aus der Adresse |

## Ideen für die Zukunft

- Ein Finale mit zwei Personen und Zeitlimit, wie in der Show
- Buzzer-Seite für die Teams auf ihren eigenen Handys
- Teilen von Katalogen über einen Link statt per Datei
- Mehrsprachigkeit
