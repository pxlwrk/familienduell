# Spielanleitung für die Spielleitung

Schön, dass du durch den Abend führst! Diese Seite begleitet dich vom Aufbau bis zur Siegerehrung.

[← Zurück zur Übersicht](../README.md)

## Die drei Ansichten

| Ansicht | Adresse | Wofür |
|---|---|---|
| **Startseite** | `/` | Spiel anlegen, einem Raum beitreten, lokalen Modus starten |
| **Regie** | `/regie/RAUMCODE` | Hier steuerst du alles. Läuft auf Smartphone, Tablet oder Laptop. |
| **Board** | `/board/RAUMCODE` | Die Anzeige für den Beamer oder Fernseher. Zeigt nur an und spielt die Sounds. |

Dazu gibt es den [Fragen-Editor](fragen.md) unter `/fragen` und die [Soundverwaltung](sounds.md) unter `/sounds`.

## Vorbereitung

### 1. Spiel anlegen

Öffne die Startseite, wähle unter „Neues Spiel“ den Fragenkatalog, trage die Teamnamen ein und tippe auf **Spiel anlegen**. Du landest direkt in der Regie. Oben siehst du den sechsstelligen **Raumcode**. Die Regie funktioniert sofort, auch wenn das Board noch nicht geöffnet ist. Sobald es da ist, verbinden sich beide von selbst.

![Startseite](img/startseite.webp)

### 2. Board am Beamer öffnen

Am Laptop, der am Beamer hängt, hast du drei Möglichkeiten:

- In der Regie auf **Board öffnen** klicken (öffnet ein neues Fenster, praktisch, wenn Regie und Board auf demselben Laptop laufen).
- Auf der Startseite unter „Spiel beitreten“ den Raumcode eingeben und **Als Board öffnen** wählen.
- In der Regie **Geräte verbinden** antippen und den QR-Code „Board“ scannen.

Auf dem Board erscheint „Beamer bereit?“. **Einmal klicken.** Damit erlaubt der Browser Ton und Vollbild, und die Sounds werden geladen. Mit der Taste **F** schaltest du jederzeit in den Vollbildmodus.

![Board wartet auf den Klick](img/board-bereit.webp)

> Das Board hält den Bildschirm wach (Wake Lock), solange das Fenster sichtbar ist. Bei sehr alten Browsern stelle den Bildschirmschoner zur Sicherheit von Hand ab.

### 3. Regie aufs Smartphone holen

Tippe in der Regie auf **Geräte verbinden** und scanne den QR-Code „Regie“ mit deinem Handy. Der Code enthält einen geheimen Schlüssel, damit nur ihr das Spiel steuern könnt. Gib ihn deshalb nur an Personen weiter, die mitsteuern sollen. Mehrere Regie-Geräte gleichzeitig sind kein Problem.

![Geräte verbinden](img/geraete-verbinden.webp)

### 4. Kurz testen

Oben in der Regie zeigen zwei Anzeigen den Zustand:

| Anzeige | Bedeutung |
|---|---|
| 🟢 **Mit Board verbunden** | Die Regie hat eine direkte Verbindung zum Board. |
| 🟡 **Suche Board …** | Das Board ist noch nicht geöffnet oder gerade nicht erreichbar. Die Regie versucht es alle paar Sekunden erneut. |
| 🔴 **Kein Zugriff** | Das Board gehört zu einer anderen Regie (siehe unten). |
| 🟢 **Board bereit** | Das Board ist online und der Ton ist freigeschaltet. |
| 🟡 **Board: Ton noch nicht freigeschaltet** | Am Board wurde „Beamer bereit?“ noch nicht angeklickt. |
| 🔴 **Board offline** | Es besteht gerade keine Verbindung zum Board. |

Unter **Ton testen** spielst du jeden Sound einmal am Board ab. Darunter meldet das Board selbst, ob der Ton aktiv ist, welcher Sound zuletzt erklungen ist, welcher Browser dort läuft und woher jeder Sound kommt (Upload, Server oder Ersatzton). Neben der Frage siehst du außerdem, ob sie am Board gerade sichtbar oder verdeckt ist.

## Ein Spieleabend

1. **Titel zeigen.** Zu Beginn zeigt das Board den Titelbildschirm mit beiden Teamnamen. Über **Board zeigt → Titel** kommst du jederzeit dorthin zurück.
2. **Intro abspielen.** Mit **Intro abspielen** läuft die Titelmusik am Board. Ein zweiter Druck stoppt sie.
3. **Runde starten.** Wähle **Runde 1**. Das Board wechselt zum Spielbildschirm, die Frage ist noch verdeckt.
4. **Frage vorlesen und zeigen.** Lies die Frage vor und decke sie mit **Frage zeigen** (Taste **Q**) auf.
5. **Antworten aufdecken.** Nennt ein Team eine Antwort, die auf deiner Liste steht, tippe sie an (oder Taste **1** bis **9**). Die Begriffe in grauer Schrift unter jeder Antwort helfen dir bei der Entscheidung, sie sind nur in der Regie sichtbar. Am Board erscheint die Antwort im Schreibmaschinenstil, die Nennungen wandern mal Multiplikator in den Topf (grüne Leiste).
6. **Daneben?** Tippe auf **Falsch (X)** (Taste **X**). Das Board zeigt groß das X und der Buzzer ertönt. Unten zählen die X-Kästchen mit.
7. **Klauen.** Nach drei X zeigt die Regie den Hinweis „Klau-Chance!“. Das andere Team darf eine Antwort nennen. Ist sie richtig, deckst du sie auf. Liegt sie daneben, tippe wieder **Falsch (X)**: Jetzt erscheint ein einzelnes X, so wie in der Show.
8. **Punkte vergeben.** Tippe auf **Punkte an …** für das Team, das die Runde gewinnt. Der Topf wandert auf dessen Punktestand, dazu ertönt der Punkte-Sound.
9. **Rest aufdecken.** Mit **Rest aufdecken** zeigst du die übrigen Antworten. Sie bringen keine Punkte mehr.
10. **Nächste Runde.** Wähle die nächste Runde (oder Pfeiltaste **→**).
11. **Siegerehrung.** Zum Schluss **Board zeigt → Sieger**. Das Board zeigt das Gewinnerteam und den Endstand, dazu läuft die Siegermelodie.

![Regie während einer Runde](img/regie.webp)

### Multiplikator

Jede Runde hat im Fragenkatalog einen Multiplikator (einfach, doppelt oder dreifach). Das Board zeigt ihn oben an, zum Beispiel „RUNDE 3 DOPPELTE PUNKTE“. In der Regie kannst du ihn unter **Punkte** jederzeit ändern. Der Topf rechnet sich dann sofort neu.

### Wenn etwas schiefgeht

- **Rückgängig** (Taste **Z** oder **Strg+Z**) nimmt die letzte Aktion zurück, auch mehrfach hintereinander. Das hilft bei versehentlich aufgedeckten Antworten oder Punkten für das falsche Team.
- Wechselst du die Runde, obwohl noch unvergebene Punkte im Topf liegen, fragt die Regie lieber einmal nach.
- Punktestände und Teamnamen kannst du unter **Teams und Punktestand** jederzeit direkt ändern.
- **Nur Buzzer** spielt den Buzzer mit einem X, ohne einen Fehler zu zählen. Praktisch, wenn jemand zu lange überlegt.

## Tastaturkürzel

**In der Regie**

| Taste | Aktion |
|---|---|
| `1` bis `9` | Antwort aufdecken |
| `X` | Falsch (zählt ein X) |
| `B` | Nur Buzzer |
| `Q` | Frage zeigen oder verbergen |
| `←` `→` | Vorherige oder nächste Runde |
| `Z` oder `Strg+Z` | Rückgängig |

**Am Board**

| Taste | Aktion |
|---|---|
| `F` | Vollbild |
| `D` | Diagnose ein- oder ausblenden (Verbindung, Spielstand, Ton) |

## Lokaler Modus

Du bedienst den Laptop am Beamer selbst und brauchst kein Smartphone? Dann wähle auf der Startseite **Lokal starten**. Regie und Board laufen in zwei Fenstern desselben Browsers und sprechen direkt miteinander, ganz ohne Netzwerkverbindung zwischen Geräten. Das ist auch die zuverlässigste Rückfallebene, falls das WLAN streikt. Klicke in der Regie auf **Board öffnen** und ziehe das neue Fenster auf den Beamer.

## Checkliste vor der Feier

- [ ] Fragenkatalog im [Editor](fragen.md) vorbereitet und einmal in der Vorschau angeschaut
- [ ] Sounds auf dem Board-Gerät geprüft (`/sounds`, siehe [Sounds](sounds.md))
- [ ] Laptop am Beamer: Ladekabel, Energiesparmodus und Benachrichtigungen aus
- [ ] Lautsprecher angeschlossen und Lautstärke getestet (**Ton testen** in der Regie)
- [ ] WLAN für Regie und Board vorhanden (oder lokalen Modus nutzen)
- [ ] Spiel angelegt, Board zeigt „Board bereit“
- [ ] Teamnamen eingetragen

## Hilfe bei Problemen

| Problem | Lösung |
|---|---|
| **Kein Ton am Board** | Schau in der Regie unter **Ton testen**: Steht dort „gesperrt“, am Board „Beamer bereit?“ anklicken. Steht dort „pausiert“, einmal irgendwo aufs Board klicken oder eine Taste drücken. Steht dort „aktiv“ und unter „Zuletzt gespielt“ erscheint der Sound, kommt der Ton am Gerät an: Prüfe dann Lautstärke und Tonausgabe (bei HDMI landet der Ton oft am Beamer statt an den Lautsprechern). Am Board blendet die Taste **D** dieselben Angaben ein. |
| **Regie zeigt dauerhaft „Suche Board …“** | Ist das Board mit genau diesem Raumcode geöffnet? Beide Geräte brauchen Internet für den Verbindungsaufbau. Am zuverlässigsten klappt es, wenn Handy und Laptop im selben WLAN sind. |
| **Gäste-WLAN verbindet nicht** | Manche Gäste- oder Hotel-WLANs verbieten Verbindungen zwischen Geräten. Dann hilft ein Hotspot vom Handy, mit dem sich auch der Laptop verbindet, oder der lokale Modus. Für Dauerprobleme lässt sich ein TURN-Server eintragen (siehe [Deployment](deployment.md)). |
| **„Board offline“ in der Regie** | Board-Fenster neu laden. Der Spielstand bleibt am Board gespeichert, die Regie verbindet sich nach wenigen Sekunden von selbst. Danach erneut „Beamer bereit?“ anklicken. |
| **Board zeigt „Schon in einem anderen Fenster geöffnet“** | Pro Raum kann nur ein Board laufen. Schließe das andere Fenster. Direkt nach dem Neuladen kann der Hinweis einige Sekunden erscheinen, bis die alte Anmeldung abgelaufen ist. |
| **Regie zeigt „Kein Zugriff“** | Das Board übernimmt den Schlüssel der ersten Regie, die sich verbindet. Weitere Regie-Geräte bitte immer über den QR-Code „Regie“ der bestehenden Regie hinzufügen. |
| **Handy-Regie sagt „nicht freigeschaltet“** | Den QR-Code „Regie“ unter **Geräte verbinden** scannen. Nur so kommt der Schlüssel aufs Handy. |
| **Bildschirm wird dunkel** | Das Board hält den Bildschirm wach, solange es sichtbar ist. Sonst Bildschirmschoner und Energiesparen am Laptop abschalten. |
| **Hinweis „Ein anderes Regie-Gerät war schneller“** | Zwei Regie-Geräte haben gleichzeitig gedrückt. Die Regie übernimmt automatisch den aktuellen Stand, einfach weiterspielen. |
