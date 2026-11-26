import type { Answer, Catalog, Mult, Round } from "./types";

export const MAX_ANSWERS = 8;
export const MAX_ROUNDS = 30;

export const DEFAULT_CATALOG: Catalog = {
  id: "kill-meetings",
  title: "Kill Meetings",
  subtitle: "Das Familienduell",
  rounds: [
    {
      q: "Womit beginnen die meisten Meetings?",
      mult: 1,
      a: [
        { text: "Hallo / Moin / Guten Morgen", points: 28, aliases: "Hallo zusammen, Hi, Tach, Guten Morgen, Moin, Herzlich willkommen" },
        { text: "Könnt ihr mich hören?", points: 18, aliases: "Hört ihr mich, Geht mein Mikro, Du bist stumm, Seht ihr meinen Screen" },
        { text: "So!", points: 13, aliases: "So, So äh, Also so" },
        { text: "Wir warten noch kurz", points: 11, aliases: "Fehlt noch jemand, Sind alle da, Wir sind vollzählig" },
        { text: "Lasst uns starten", points: 6, aliases: "Dann fangen wir an, Ich würde mal starten" },
        { text: "Wer hat eingeladen?", points: 4, aliases: "Ich habe eingeladen" },
      ],
    },
    {
      q: "Was machst du in Online Meetings nebenbei, das nichts mit dem Meeting zu tun hat?",
      mult: 1,
      a: [
        { text: "E-Mails checken", points: 46, aliases: "Mails lesen, beantworten, schreiben" },
        { text: "Social Media", points: 12, aliases: "LinkedIn, Instagram, TikTok scrollen" },
        { text: "Chatten", points: 11, aliases: "Teams Nachrichten, WhatsApp, Slack, Texten" },
        { text: "Mit der Technik kämpfen", points: 5, aliases: "Mute, Bildschirm teilen, Technik geht nicht" },
        { text: "Online Shopping", points: 4, aliases: "Zalando" },
        { text: "Haushalt", points: 4, aliases: "Wäsche aufhängen, Küche aufräumen, Pakete annehmen" },
      ],
    },
    {
      q: "Nenne eine Ausrede, warum die Kamera aus bleiben muss.",
      mult: 2,
      a: [
        { text: "Schlechtes Internet", points: 26, aliases: "Verbindung, WLAN, Bandbreite, Netz, Empfang" },
        { text: "Technische Probleme", points: 20, aliases: "Update, IT Probleme, Teams erkennt Kamera nicht, Störung" },
        { text: "Kamera kaputt", points: 16, aliases: "Kamera geht nicht, funktioniert nicht, gestern ging sie noch" },
        { text: "Bin unterwegs", points: 7, aliases: "Im Zug, im Auto, mobil, nicht am Platz" },
        { text: "Haustier / Kinder im Raum", points: 7, aliases: "Katze, Hund, Baby stillen, Kind hat Knete auf die Linse geklebt" },
        { text: "Frisur sitzt nicht", points: 5, aliases: "Bad Hair Day, nicht angezogen, gerade aus der Dusche" },
      ],
    },
    {
      q: "Womit wird in Meetings am meisten Zeit verschwendet?",
      mult: 3,
      a: [
        { text: "Endlose Diskussionen", points: 18, aliases: "Detaildiskussionen, Grundsatzdiskussionen, jede Meinung muss gehört werden" },
        { text: "Monologe / Selbstdarsteller", points: 11, aliases: "Vielredner, Mansplaining, Ego, Alphatiere" },
        { text: "Im Kreis drehen / Gelaber", points: 9, aliases: "Drumherum reden, Bullshit Bingo, Dummschwätzen" },
        { text: "Warten auf Zuspätkommer", points: 8, aliases: "Warten bis alle da sind" },
        { text: "Wiederholungen", points: 7, aliases: "Wiederkäuen, alles gesagt aber nicht von jedem" },
        { text: "Kein Ziel / keine Agenda", points: 7, aliases: "Was machen wir hier eigentlich, Ziel suchen" },
      ],
    },
  ],
};

export function newId(): string {
  return Math.random().toString(36).slice(2, 10);
}

export function emptyCatalog(): Catalog {
  return {
    id: newId(),
    title: "Unser Familienduell",
    subtitle: "Das große Fest",
    rounds: [{ q: "", mult: 1, a: [{ text: "", points: 0 }, { text: "", points: 0 }, { text: "", points: 0 }] }],
  };
}

const str = (v: unknown, max = 200): string => (typeof v === "string" ? v : v == null ? "" : String(v)).slice(0, max);
const num = (v: unknown): number => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(0, Math.min(999, n)) : 0;
};
const mult = (v: unknown): Mult => (v === 2 || v === "2" ? 2 : v === 3 || v === "3" ? 3 : 1);

function parseAnswer(a: unknown): Answer | null {
  if (Array.isArray(a)) {
    // altes Format: [Text, Nennungen, Aliase]
    return { text: str(a[0]), points: num(a[1]), aliases: str(a[2], 500) || undefined };
  }
  if (a && typeof a === "object") {
    const o = a as Record<string, unknown>;
    return { text: str(o.text ?? o.t), points: num(o.points ?? o.p), aliases: str(o.aliases ?? o.al, 500) || undefined };
  }
  return null;
}

function parseRound(r: unknown): Round | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  const answers = Array.isArray(o.a) ? o.a : Array.isArray(o.answers) ? o.answers : [];
  const a = answers.map(parseAnswer).filter((x): x is Answer => !!x).slice(0, MAX_ANSWERS);
  return { q: str(o.q ?? o.question, 300), mult: mult(o.mult), a };
}

/**
 * Liest einen Katalog im neuen Format ({title, subtitle, rounds}) oder
 * im alten fragen.json-Format (Array von Runden mit Antworten als [Text, Nennungen, Aliase]).
 */
export function parseCatalog(input: unknown, fallbackTitle = "Importierter Katalog"): Catalog {
  let roundsRaw: unknown[] = [];
  let title = fallbackTitle;
  let subtitle = "Das Familienduell";
  let id = newId();
  if (Array.isArray(input)) roundsRaw = input;
  else if (input && typeof input === "object") {
    const o = input as Record<string, unknown>;
    roundsRaw = Array.isArray(o.rounds) ? o.rounds : [];
    if (typeof o.title === "string" && o.title.trim()) title = o.title;
    if (typeof o.subtitle === "string") subtitle = o.subtitle;
    if (typeof o.id === "string" && o.id) id = o.id.slice(0, 40);
  } else throw new Error("Unbekanntes Format");
  const rounds = roundsRaw.map(parseRound).filter((x): x is Round => !!x && x.a.length > 0).slice(0, MAX_ROUNDS);
  if (!rounds.length) throw new Error("Keine gültigen Runden gefunden");
  return { id, title: str(title, 60), subtitle: str(subtitle, 80), rounds };
}

/** Prüft, ob ein Katalog spielbar ist, und liefert verständliche Hinweise. */
export function validateCatalog(c: Catalog): string[] {
  const msgs: string[] = [];
  if (!c.title.trim()) msgs.push("Bitte gib dem Katalog einen Titel.");
  if (!c.rounds.length) msgs.push("Der Katalog braucht mindestens eine Runde.");
  c.rounds.forEach((r, i) => {
    if (!r.q.trim()) msgs.push(`Runde ${i + 1}: Die Frage fehlt noch.`);
    const filled = r.a.filter((a) => a.text.trim());
    if (filled.length < 1) msgs.push(`Runde ${i + 1}: Mindestens eine Antwort wird benötigt.`);
    for (let j = 1; j < r.a.length; j++) {
      if (r.a[j].points > r.a[j - 1].points) {
        msgs.push(`Runde ${i + 1}: Antworten sind nicht absteigend nach Nennungen sortiert.`);
        break;
      }
    }
  });
  return msgs;
}

/** Entfernt leere Antworten, damit das Board sauber bleibt. */
export function cleanCatalog(c: Catalog): Catalog {
  return {
    ...c,
    rounds: c.rounds
      .map((r) => ({ ...r, a: r.a.filter((a) => a.text.trim()).slice(0, MAX_ANSWERS) }))
      .filter((r) => r.a.length > 0),
  };
}
