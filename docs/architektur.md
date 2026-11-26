# Architektur

Ein Blick unter die Haube für alle, die das Familienduell erweitern oder verstehen möchten.

[← Zurück zur Übersicht](../README.md)

## Überblick

```mermaid
flowchart LR
  subgraph Vercel["Vercel (nur statische Dateien)"]
    WEB[Next.js-Seiten]
  end
  VM["PeerJS-Vermittlungsserver<br/>(nur Verbindungsaufbau)"]
  subgraph Feier["Auf der Feier"]
    B["Board<br/>Beamer-Laptop<br/>= Zentrale"]
    R1[Regie<br/>Smartphone]
    R2[Regie<br/>Laptop]
  end

  WEB -. "Seite laden" .-> B
  WEB -. "Seite laden" .-> R1
  B -- "meldet sich als familienduell-v2-RAUMCODE an" --> VM
  R1 -- "sucht das Board" --> VM
  R1 <== "WebRTC DataChannel<br/>Spielstand, Präsenz" ==> B
  R2 <== "WebRTC DataChannel" ==> B
```

Das Prinzip stammt aus der ersten Version: **Nur die Regie verändert den Spielstand, das Board stellt ihn dar und spielt die Sounds ab.** Neu ist, dass das Board gleichzeitig die **Zentrale** ist: Es nimmt die Verbindungen der Regie-Geräte an, speichert den Stand und verteilt ihn weiter. Ein eigener Server oder eine Datenbank ist nicht nötig.

## Verzeichnisse

```
app/
  page.tsx, StartClient.tsx        Startseite
  regie/[room]/RegieClient.tsx     Regie
  board/[room]/BoardClient.tsx     Board-Seite: Zentrale, Sounds, Vollbild, Wake Lock
  fragen/EditorClient.tsx          Fragen-Editor
  sounds/SoundsClient.tsx          Soundverwaltung
  *.css                            Styles; board.css enthält das TV-Design
components/
  Board.tsx                        Das Board als reine Darstellung des Spielstands
  useFit.ts                        Verkleinert Text, bis er passt (lange Teamnamen)
  ui.tsx                           Bestätigungsdialog und Hinweise
lib/
  game.ts                          Spiellogik als reine Funktionen
  types.ts                         Datentypen
  catalogs.ts                      Beispielkatalog, Import, Prüfung
  sync.ts                          Verbindung: Regie-Link, Board-Zentrale, lokaler Modus
  peer.ts                          PeerJS-Einstellungen (STUN, TURN, eigener Server)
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

## Synchronisation per WebRTC

### Raum anlegen

Beim Anlegen erzeugt der Browser der Regie einen sechsstelligen **Raumcode** und einen zufälligen **Regie-Schlüssel** (UUID). Beides bleibt im `localStorage` der Regie. Es gibt keinen Server, der davon erfährt.

### Verbindungsaufbau

1. Das Board meldet sich beim PeerJS-Vermittlungsserver unter der festen ID `familienduell-v2-RAUMCODE` an.
2. Jede Regie meldet sich mit einer zufälligen ID an und verbindet sich mit dieser Board-ID. Ist das Board noch nicht da, versucht sie es alle drei Sekunden erneut und arbeitet bis dahin lokal weiter.
3. Über den aufgebauten **DataChannel** (zuverlässig, JSON) tauschen beide Nachrichten aus. Der Vermittlungsserver ist danach nicht mehr beteiligt.

### Nachrichten

| Richtung | Nachricht | Bedeutung |
|---|---|---|
| Regie → Board | `hello { key }` | Anmeldung mit Regie-Schlüssel |
| Board → Regie | `welcome { state }` | Anmeldung akzeptiert, aktueller Stand des Boards (oder `null`) |
| Board → Regie | `denied` | Falscher Schlüssel, Verbindung wird geschlossen |
| Regie → Board | `state { key, state }` | Neuer Spielstand |
| Board → Regie | `state { state }` | Stand von einer anderen Regie, an alle übrigen verteilt |
| Board → Regie | `state { state, reject: true }` | Änderung abgelehnt, weil eine andere Regie schneller war |
| Board → Regie | `presence { audio, fullscreen, sounds }` | Board-Status, alle fünf Sekunden |

### Wer hat den aktuellen Stand?

Entscheidend ist immer die **höhere Versionsnummer**. Nach `welcome` übernimmt die Regie den Stand des Boards, wenn er neuer ist, sonst schickt sie ihren eigenen. Das Board akzeptiert nur Stände mit höherer Version und speichert sie in seinem `localStorage`. Lädt jemand das Board neu, ist der Stand sofort wieder da. Die Regie speichert ihren Stand ebenfalls, damit sie ohne Board weiterarbeiten kann.

### Lokaler Modus

Für den Raum `LOKAL` laufen Stand und Präsenz über `BroadcastChannel` und `localStorage` zwischen Fenstern desselben Browsers, ganz ohne Netzwerk.

## Sicherheit

- **Vertrauen beim ersten Kontakt:** Das Board übernimmt den Schlüssel der ersten Regie, die sich anmeldet, und speichert ihn. Danach nimmt es nur noch Änderungen mit genau diesem Schlüssel an. Fremde mit dem Board-Link können also nichts verändern.
- Weitere Regie-Geräte bekommen den Schlüssel über den QR-Code „Regie“. Er steht im Adressteil nach `#`, wird also nie an einen Server übertragen und sofort aus der Adresszeile entfernt.
- Eingehende Stände werden auf Form und Größe geprüft.
- Raumcodes bestehen aus sechs Zeichen ohne verwechselbare Zeichen wie `0`, `O`, `1` oder `I`. Da der öffentliche Vermittlungsserver von vielen Anwendungen genutzt wird, tragen die IDs zusätzlich ein eigenes Präfix.

## Warum WebRTC und kein eigener Server?

Echtzeit über WebSockets (etwa mit Socket.io oder FeathersJS) braucht einen dauerhaft laufenden Prozess. Vercel stellt aber nur kurzlebige Funktionen bereit, die keine WebSocket-Verbindungen annehmen und keinen gemeinsamen Arbeitsspeicher haben. Man bräuchte also zusätzliches Hosting oder eine Datenbank. Mit WebRTC entfällt beides: Die Seite ist rein statisch und kostenlos, die Geräte sprechen direkt miteinander.

**Grenzen:** Für den Verbindungsaufbau brauchen beide Geräte Internet und den Vermittlungsserver. In Netzen, die Direktverbindungen verhindern, hilft ein TURN-Server (siehe [Deployment](deployment.md)). Ohne Internet gibt es den lokalen Modus oder einen eigenen PeerJS-Server im WLAN.

## Das Board

[`components/Board.tsx`](../components/Board.tsx) zeichnet eine feste Bühne von 1920 × 1080 Pixeln und skaliert sie per `transform` auf den verfügbaren Platz. So sieht das Board auf jedem Beamer gleich aus, bei 4:3 mit schwarzem Rand oben und unten. Alle Maße in [`app/board.css`](../app/board.css) stammen aus dem Original und wurden von `vh`/`vw` in feste Pixel umgerechnet. Dieselbe Komponente dient auch als Vorschau in Regie, Editor und Startseite.

## Tests

```bash
npm test
```

Die Tests in [`tests/game.test.ts`](../tests/game.test.ts) prüfen unter anderem Aufdecken mit Multiplikator, Rest aufdecken ohne Punkte, drei X mit anschließendem Klau-X, einmalige Punktevergabe, Neuberechnung beim Multiplikatorwechsel, Rückgängig und den Import des alten Formats.

Für einen Test der Verbindung im lokalen Netz eignet sich ein eigener PeerJS-Server (`npx peerjs --port 9000`) zusammen mit den Variablen aus [Deployment](deployment.md).

## Was aus den offenen Punkten der ersten Version wurde

| Offener Punkt | Lösung |
|---|---|
| Rundenwechsel löscht die laufende Runde ohne Rückfrage | Bestätigungsdialog, wenn noch Punkte im Topf liegen |
| Kein Rückgängig | Verlauf der letzten 30 Aktionen, Taste `Z` |
| Sounds bleiben bei abweichenden Uhren aus | Fortlaufender Ereigniszähler statt Zeitstempel |
| Regie sieht nicht, ob der Beamer online ist | Board meldet Verbindung, Ton- und Soundstatus |
| Klauen zeigt drei X statt einem | Klau-Modus nach drei X, danach ein einzelnes X |
| Lange Teamnamen werden abgeschnitten | Feste Bühne und automatische Schriftverkleinerung |
| Bildschirmschoner | Wake Lock API am Board |
| Board zeigt kurz einen alten Stand | Board ist die Zentrale und lädt seinen gespeicherten Stand |
| Ansicht bleibt dauerhaft gespeichert | Die Rolle ergibt sich aus der Adresse |
| Geräteübergreifend nur als claude.ai Artifact | WebRTC zwischen beliebigen Geräten |

## Ideen für die Zukunft

- Ein Finale mit zwei Personen und Zeitlimit, wie in der Show
- Buzzer-Seite für die Teams auf ihren eigenen Handys
- Teilen von Katalogen über einen Link statt per Datei
- Mehrsprachigkeit
