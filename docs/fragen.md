# Fragen und Kataloge

Ein Familienduell lebt von guten Fragen. Hier erfährst du, wie du eigene Kataloge anlegst, teilst und was eine Umfrage richtig unterhaltsam macht.

[← Zurück zur Übersicht](../README.md)

## Der Fragen-Editor

Unter `/fragen` (oder über den Link auf der Startseite) findest du den Editor.

![Fragen-Editor](img/fragen-editor.webp)

- **Neuer Katalog** legt einen leeren Katalog an. Jede Änderung wird sofort im Browser gespeichert.
- **Titel und Untertitel** erscheinen groß auf dem Titelbildschirm des Boards und in der gelben Leiste.
- Pro Runde trägst du die **Frage**, den **Multiplikator** (einfach, doppelt, dreifach) und bis zu **8 Antworten** ein.
- Jede Antwort hat einen **Text für das Board**, die **Anzahl der Nennungen** und optional **„Gilt auch“**: Begriffe, die ebenfalls als Treffer zählen. Diese sieht nur die Regie.
- Mit **↑ ↓** sortierst du Runden und Antworten um, **Nach Nennungen sortieren** bringt die Antworten in die richtige Reihenfolge.
- Ein Hinweisfeld prüft den Katalog und sagt dir freundlich, wenn noch etwas fehlt.
- Unter **Vorschau auf dem Board** siehst du jede Runde so, wie sie später am Beamer aussieht.
- Der mitgelieferte **Kill-Meetings-Katalog** ist schreibgeschützt. Mit **Als Kopie bearbeiten** machst du daraus deinen eigenen.

### Katalog ins Spiel laden

- Beim Anlegen eines Spiels wählst du den Katalog auf der Startseite aus.
- Während des Spiels wechselst du in der Regie unter **Fragenkatalog** zu einem anderen Katalog. Teamnamen und Punktestand bleiben dabei erhalten.

> Kataloge liegen im Browser (localStorage) des Geräts, auf dem du sie bearbeitest. Lege sie am besten auf dem Gerät an, auf dem du auch das Spiel startest, oder übertrage sie per Export und Import.

## Import und Export

**Exportieren** lädt den Katalog als JSON-Datei herunter. **JSON importieren** liest eine Datei ein. So kannst du Kataloge sichern, an Freundinnen und Freunde weitergeben oder auf ein anderes Gerät bringen.

### Dateiformat

```json
{
  "title": "Sommerfest 2026",
  "subtitle": "Das große Familienduell",
  "rounds": [
    {
      "q": "Was darf beim Grillen auf keinen Fall fehlen?",
      "mult": 1,
      "a": [
        { "text": "Würstchen", "points": 34, "aliases": "Bratwurst, Grillwurst" },
        { "text": "Bier", "points": 21 },
        { "text": "Kohle", "points": 15, "aliases": "Holzkohle, Briketts" },
        { "text": "Ketchup", "points": 9 },
        { "text": "Gute Laune", "points": 6 }
      ]
    }
  ]
}
```

| Feld | Bedeutung |
|---|---|
| `title` | Titel des Katalogs, groß auf dem Board (bis 60 Zeichen) |
| `subtitle` | Untertitel auf dem Titelbildschirm (bis 80 Zeichen) |
| `rounds[].q` | Die Frage |
| `rounds[].mult` | Multiplikator: `1`, `2` oder `3` |
| `rounds[].a[].text` | Antwort, wie sie auf dem Board erscheint |
| `rounds[].a[].points` | Anzahl der Nennungen (0 bis 999) |
| `rounds[].a[].aliases` | Optional: weitere Begriffe, die als Treffer gelten (nur in der Regie sichtbar) |

### Das alte Format

Dateien aus der ersten Version (`src/fragen.json`) lassen sich direkt importieren. Dort ist jede Antwort eine Liste aus Text, Nennungen und Aliasbegriffen:

```json
[
  {
    "q": "Womit beginnen die meisten Meetings?",
    "mult": 1,
    "a": [["Hallo / Moin / Guten Morgen", 28, "Hallo zusammen, Hi, Moin"]]
  }
]
```

Der Titel wird dann aus dem Dateinamen übernommen und lässt sich im Editor anpassen.

## Tipps für eine gute Umfrage

- **Wirklich fragen.** Am meisten Spaß macht es, wenn echte Menschen geantwortet haben, zum Beispiel per Online-Formular unter Gästen, Kolleginnen und Kollegen. 50 bis 100 Antworten pro Frage reichen völlig.
- **Offene Fragen stellen.** „Nenne etwas, das …“ oder „Was machst du, wenn …“ erzeugt bunte Antworten.
- **Antworten bündeln.** Fasse ähnliche Antworten zusammen und notiere die Varianten unter „Gilt auch“. So entscheidest du am Abend schnell und fair.
- **Fünf bis sechs Antworten pro Runde** sind ideal. Das Board zeigt bis zu acht, bei mehr als sechs wird die Schrift etwas kleiner.
- **Sortierung.** Die häufigste Antwort steht oben. Der Editor weist dich darauf hin, wenn die Reihenfolge nicht stimmt.
- **Steigerung.** Die letzten Runden mit doppelten oder dreifachen Punkten halten das Spiel bis zum Schluss spannend.
- **Bei Mehrfachantworten** zählt am besten nur die zuerst genannte Antwort einer Person. So bleibt die Summe bei höchstens 100.
