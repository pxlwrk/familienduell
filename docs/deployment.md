# Deployment

So bringst du das Familienduell online. Die gute Nachricht vorweg: Es ist eine rein statische Seite. Es gibt keine Datenbank, keine Konten bei Drittanbietern und keine Zugangsschlüssel. Der kostenlose Hobby-Tarif von Vercel reicht vollkommen.

[← Zurück zur Übersicht](../README.md)

## Auf Vercel veröffentlichen

1. In Vercel auf **Add New → Project** gehen.
2. Das Repository `familienduell` auswählen und **Import** klicken.
3. Vercel erkennt Next.js automatisch. Du musst nichts einstellen.
4. **Deploy** klicken. Nach etwa einer Minute ist die Seite erreichbar.

Fertig! Jede Änderung im Repository wird von Vercel automatisch neu veröffentlicht.

### Ausprobieren

Lege auf der Startseite ein Spiel an, öffne am zweiten Gerät das Board mit dem Raumcode und decke in der Regie eine Antwort auf. Zeigt die Regie „Mit Board verbunden“ und erscheint die Antwort am Board, ist alles bereit.

## Wie die Geräte zueinander finden

Regie und Board verbinden sich per **WebRTC** direkt miteinander. Für das gegenseitige Finden nutzt die App zwei kostenlose öffentliche Dienste:

| Dienst | Aufgabe | Voreinstellung |
|---|---|---|
| **PeerJS-Vermittlungsserver** | Stellt die Verbindung zwischen Regie und Board her. Danach fließen die Spieldaten direkt zwischen den Geräten. | Öffentlicher PeerJS-Server (`0.peerjs.com`) |
| **STUN-Server** | Hilft den Geräten, ihre Adresse im Internet herauszufinden. | Öffentliche STUN-Server von Google und Twilio |

Beide sind kostenlos und brauchen keine Anmeldung. Über sie laufen keine Spielinhalte.

## Optionale Einstellungen

Für die allermeisten Feiern brauchst du hier nichts zu tun. Die folgenden Umgebungsvariablen helfen in besonderen Situationen. Du trägst sie im Vercel-Projekt unter **Settings → Environment Variables** ein und veröffentlichst danach neu. Eine Vorlage liegt in [`.env.example`](../.env.example).

### TURN-Server für schwierige Netze

In manchen Netzen ist keine direkte Verbindung möglich, etwa in Gäste-WLANs, die Geräte voneinander abschotten, oder bei manchen Mobilfunkanbietern. Ein TURN-Server leitet die Daten dann weiter. Einige Anbieter haben einen kostenlosen Einstiegstarif.

| Variable | Beispiel |
|---|---|
| `NEXT_PUBLIC_TURN_URL` | `turn:turn.example.org:3478,turns:turn.example.org:5349` |
| `NEXT_PUBLIC_TURN_USER` | Benutzername |
| `NEXT_PUBLIC_TURN_PASS` | Passwort |

Hinweis: Diese Werte stehen später im Code der Webseite. Verwende deshalb nur Zugangsdaten, die ausschließlich für TURN gedacht sind.

### Eigener PeerJS-Server

Wer unabhängig vom öffentlichen Vermittlungsserver sein möchte, kann einen eigenen betreiben, zum Beispiel auf einem kleinen Server oder im lokalen Netz:

```bash
npx peerjs --port 9000
```

| Variable | Beispiel |
|---|---|
| `NEXT_PUBLIC_PEER_HOST` | `peer.example.org` oder `192.168.1.20` |
| `NEXT_PUBLIC_PEER_PORT` | `443` oder `9000` |
| `NEXT_PUBLIC_PEER_PATH` | `/` |
| `NEXT_PUBLIC_PEER_SECURE` | `true` bei HTTPS, sonst `false` |

## Spielen ganz ohne Internet

Auch das geht. Zwei Möglichkeiten:

- **Lokaler Modus:** Regie und Board laufen in zwei Fenstern auf demselben Laptop. Braucht nur einmal das Laden der Seite.
- **Alles im eigenen WLAN:** Auf dem Laptop am Beamer einen PeerJS-Server und die App starten. Die Handys im selben WLAN öffnen die Adresse des Laptops.

```bash
npx peerjs --port 9000 --host 0.0.0.0
```

```bash
NEXT_PUBLIC_PEER_HOST=192.168.1.20 NEXT_PUBLIC_PEER_PORT=9000 NEXT_PUBLIC_PEER_SECURE=false npm run build
```

```bash
npm start
```

Ersetze `192.168.1.20` durch die Adresse deines Laptops im WLAN. Die Handys öffnen dann `http://192.168.1.20:3000`.

## Lokale Entwicklung

```bash
npm install
```

```bash
npm run dev
```

| Befehl | Zweck |
|---|---|
| `npm run build` | Produktions-Build erstellen |
| `npm start` | Produktions-Build lokal starten |
| `npm test` | Tests der Spiellogik ausführen |
| `npm run lint` | Code prüfen |
| `npm run typecheck` | TypeScript prüfen |

## Kosten

**Null.** Vercel liefert nur statische Dateien aus, das ist im Hobby-Tarif kostenlos. Der öffentliche PeerJS-Server und die STUN-Server sind ebenfalls kostenlos. Es fallen keine Abfragen oder Datenbankkosten an, ganz gleich wie oft und wie lange ihr spielt.

## Sounds

Die Original-Sounds sind nicht im Repository. Bei einem Deployment aus GitHub lädst du sie am besten direkt im Browser des Board-Geräts hoch (siehe [Sounds](sounds.md)). Alternativ veröffentlichst du mit der Vercel CLI aus deinem lokalen Ordner, in dem die Dateien unter `public/sounds/` liegen:

```bash
npx vercel deploy --prod
```

Die Datei [`.vercelignore`](../.vercelignore) sorgt dafür, dass die Sounds dabei mit hochgeladen werden.

## Datenschutz

- Es gibt keinen eigenen Server, der Spielstände speichert. Der Spielstand liegt im Browser von Regie und Board.
- Der Vermittlungsserver sieht nur die zufällige Raumkennung und technische Verbindungsdaten, keine Spielinhalte.
- Es gibt keine Konten, keine Cookies und kein Tracking.
- Eigene Fragenkataloge und hochgeladene Sounds bleiben im Browser des jeweiligen Geräts.
