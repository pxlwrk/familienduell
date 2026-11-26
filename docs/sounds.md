# Sounds

Der Klang macht das Familienduell erst richtig lebendig. Hier steht, welche Sounds es gibt und wie sie auf das Board kommen.

[← Zurück zur Übersicht](../README.md)

## Welche Datei wann erklingt

| Datei | Wann sie läuft |
|---|---|
| `intro.mp3` | Button „Intro abspielen“ in der Regie |
| `ding.mp3` | Eine Antwort wird aufgedeckt |
| `komplett.mp3` | Die letzte Antwort einer Runde ist aufgedeckt oder „Rest aufdecken“ |
| `buzzer.mp3` | „Falsch (X)“ und „Nur Buzzer“ |
| `punkte.mp3` | „Punkte an …“ |
| `sieger.mp3` | Wechsel zum Siegerbildschirm |

Alle Sounds erklingen **nur am Board**, also dort, wo die Lautsprecher angeschlossen sind. Die Regie bleibt stumm.

## Rechtlicher Hinweis

Die Original-Sounds stammen aus der TV-Sendung. Deshalb sind sie nicht Teil dieses Repositorys und per `.gitignore` ausgeschlossen. Nutze sie nur im privaten Rahmen und lade sie nicht in ein öffentliches Repository hoch.

## So kommen die Sounds aufs Board

Das Board sucht für jeden Sound in dieser Reihenfolge:

1. **Upload im Browser** des Board-Geräts (gespeichert in IndexedDB)
2. **Datei auf der Webseite** unter `public/sounds/`
3. **Ersatzton**, der im Browser erzeugt wird (das Intro bleibt dann stumm)

### Weg 1: Upload im Browser (empfohlen für Vercel)

1. Öffne auf dem Laptop, der später am Beamer hängt, die Seite `/sounds` (auch verlinkt auf der Startseite und im Board unter „Sounds verwalten“).
2. Wähle **Mehrere Dateien hochladen** und markiere alle sechs MP3-Dateien auf einmal. Die Zuordnung erfolgt automatisch über den Dateinamen. Alternativ wählst du für jeden Sound einzeln **Datei wählen**.
3. Mit **▶ Anhören** prüfst du jeden Sound.

Die Dateien bleiben in diesem Browser gespeichert, auch nach einem Neustart. Sie verlassen das Gerät nicht. Ist das Board im selben Browser schon geöffnet, lädt es neue Uploads automatisch nach.

![Soundverwaltung](img/sounds.webp)

### Weg 2: Dateien im Ordner `public/sounds/`

Lege die MP3-Dateien mit den Namen aus der Tabelle in `public/sounds/` ab. Für die lokale Entwicklung (`npm run dev`) ist das der bequemste Weg.

Bei einem Deployment aus GitHub kommen diese Dateien nicht mit, weil sie per `.gitignore` ausgeschlossen sind. Möchtest du sie trotzdem mitliefern, veröffentliche direkt aus deinem lokalen Ordner mit der Vercel CLI:

```bash
npx vercel deploy --prod
```

Die Vercel CLI lädt die Dateien aus deinem Arbeitsordner hoch. Achte darauf, dass das Projekt dann nicht öffentlich auffindbar ist, wenn du die Original-Sounds verwendest.

## Ton am Board freischalten

Browser spielen Ton erst ab, nachdem jemand auf der Seite geklickt hat. Deshalb zeigt das Board beim Öffnen „Beamer bereit?“. Ein Klick genügt: Ton und Vollbild sind freigeschaltet und die Sounds werden geladen. In der Regie siehst du anschließend „Board bereit“ und unter **Ton testen**, woher jeder Sound kommt.

## Jeder Sound genau einmal

Die Regie sendet Sounds als Ereignisse mit einer fortlaufenden Nummer. Das Board merkt sich die zuletzt gespielte Nummer und spielt nur neue Ereignisse ab. Lädt jemand das Board neu, erklingen deshalb keine alten Sounds noch einmal. Unterschiedlich gestellte Uhren an Regie und Board spielen keine Rolle mehr.
