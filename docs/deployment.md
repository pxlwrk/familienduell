# Deployment

So bringst du das Familienduell online, damit Smartphone und Beamer-Laptop über das Internet zusammenspielen.

[← Zurück zur Übersicht](../README.md)

## Was du brauchst

- Ein kostenloses Konto bei [Vercel](https://vercel.com)
- Dieses Repository auf GitHub (zum Beispiel `pxlwrk/familienduell`)
- Eine Upstash-Redis-Datenbank, die du direkt in Vercel anlegst (ebenfalls kostenlos)

## Schritt für Schritt

### 1. Projekt in Vercel anlegen

1. In Vercel auf **Add New → Project** gehen.
2. Das Repository `familienduell` auswählen und **Import** klicken.
3. Vercel erkennt Next.js automatisch. Du musst nichts weiter einstellen.
4. **Deploy** klicken. Nach etwa einer Minute ist die Seite erreichbar.

Die Startseite zeigt jetzt noch einen freundlichen Hinweis, dass keine Datenbank verbunden ist. Das holen wir im nächsten Schritt nach.

### 2. Upstash Redis verbinden

1. Im Vercel-Projekt den Reiter **Storage** öffnen.
2. **Create Database** bzw. **Browse Marketplace** wählen und **Upstash for Redis** aussuchen.
3. Region möglichst nah an deinen Gästen wählen (zum Beispiel Frankfurt), den kostenlosen Tarif nehmen und die Datenbank mit dem Projekt verbinden.
4. Vercel setzt die Umgebungsvariablen automatisch. Unter **Deployments** das letzte Deployment mit **Redeploy** neu bauen, damit die Variablen greifen.

Fertig! Der Hinweis auf der Startseite verschwindet, und Räume funktionieren über alle Geräte hinweg.

### 3. Ausprobieren

Lege auf der Startseite ein Spiel an, öffne am zweiten Gerät das Board und decke in der Regie eine Antwort auf. Erscheint sie am Board, ist alles bereit.

## Umgebungsvariablen

Die App liest eines dieser beiden Paare. Beim Verbinden über den Vercel Marketplace werden sie automatisch gesetzt.

| Variable | Beschreibung |
|---|---|
| `KV_REST_API_URL` | REST-Adresse der Upstash-Datenbank |
| `KV_REST_API_TOKEN` | Zugangstoken mit Schreibrechten |
| `UPSTASH_REDIS_REST_URL` | Alternative Bezeichnung, falls du Upstash direkt verbindest |
| `UPSTASH_REDIS_REST_TOKEN` | Alternative Bezeichnung für das Token |

Eine Vorlage liegt in [`.env.example`](../.env.example). Für die lokale Entwicklung kannst du sie als `.env.local` kopieren und ausfüllen. Ohne Variablen nutzt die App einen Speicher im Arbeitsspeicher. Das ist lokal ideal, auf Vercel aber nicht zuverlässig, weil dort mehrere Serverinstanzen laufen können.

## Lokale Entwicklung

```bash
npm install
```

```bash
npm run dev
```

Weitere Befehle:

| Befehl | Zweck |
|---|---|
| `npm run build` | Produktions-Build erstellen |
| `npm start` | Produktions-Build lokal starten |
| `npm test` | Tests der Spiellogik ausführen |
| `npm run lint` | Code prüfen |
| `npm run typecheck` | TypeScript prüfen |

Im lokalen Netzwerk kannst du so auch ohne Vercel spielen: Starte `npm run build` und dann `npm start`, und öffne am Handy die Adresse deines Rechners mit Port 3000 (zum Beispiel `http://192.168.1.20:3000`). Da alle Geräte denselben Server nutzen, funktioniert das auch ohne Redis.

## Kosten

Für private Feiern reicht der kostenlose Rahmen in aller Regel völlig aus.

- **Vercel (Hobby):** Die Live-Verbindung läuft über Server-Sent Events. Jede Verbindung ist ein Funktionsaufruf, der nach rund 50 Sekunden endet und sich automatisch erneuert. Die Funktion wartet dabei überwiegend, was kaum Rechenzeit kostet.
- **Upstash Redis (Free):** Jedes verbundene Gerät fragt etwa dreimal pro Sekunde eine kleine Versionsnummer ab. Ein vierstündiger Abend mit Board und zwei Regie-Geräten liegt grob bei 100.000 bis 150.000 Befehlen. Das kostenlose Monatskontingent von Upstash ist deutlich größer (aktuelle Grenzen findest du in der Upstash-Preisübersicht). Ohne geöffnete Seiten entstehen keine Abfragen.
- Räume verfallen 48 Stunden nach der letzten Aktion von selbst.

## Sounds auf dem Server

Die Original-Sounds sind nicht im Repository. Bei einem Deployment aus GitHub lädst du sie deshalb am besten direkt im Browser des Board-Geräts hoch (siehe [Sounds](sounds.md)). Alternativ veröffentlichst du mit der Vercel CLI aus deinem lokalen Ordner, in dem die Dateien unter `public/sounds/` liegen:

```bash
npx vercel deploy --prod
```

Die Datei [`.vercelignore`](../.vercelignore) sorgt dafür, dass die Sounds dabei mit hochgeladen werden.

## Datenschutz

- Gespeichert wird nur der Spielstand (Fragenkatalog, Teamnamen, Punkte) und ein zufälliger Regie-Schlüssel.
- Es gibt keine Konten, keine Cookies und kein Tracking.
- Eigene Fragenkataloge und hochgeladene Sounds bleiben im Browser des jeweiligen Geräts.
