export type Answer = {
  /** Text auf dem Board */
  text: string;
  /** Anzahl der Nennungen in der Umfrage */
  points: number;
  /** Begriffe, die als Treffer gelten (sieht nur die Regie) */
  aliases?: string;
};

export type Mult = 1 | 2 | 3;

export type Round = {
  q: string;
  mult: Mult;
  a: Answer[];
};

export type Catalog = {
  id: string;
  title: string;
  subtitle: string;
  rounds: Round[];
};

export type Team = { name: string; score: number };
export type Screen = "title" | "game" | "win";
export type SoundKey = "ding" | "buzz" | "done" | "fan" | "win";
/** s = mit Punkten aufgedeckt, v = nur gezeigt (ohne Punkte) */
export type RevealState = "s" | "v";

export type GameEvent =
  | { seq: number; type: "sfx"; k: SoundKey | "dingdone" }
  | { seq: number; type: "x"; n: number }
  | { seq: number; type: "intro"; on: boolean };

export type GameState = {
  /** Versionsnummer, steigt mit jeder Änderung */
  v: number;
  catalog: Catalog;
  teams: [Team, Team];
  screen: Screen;
  round: number;
  mult: Mult;
  rev: Record<number, RevealState>;
  strikes: number;
  /** Nach drei X darf das andere Team klauen */
  steal: boolean;
  pot: number;
  banked: boolean;
  bankedPts: number;
  bankedTo: 0 | 1 | null;
  showQ: boolean;
  intro: { on: boolean; since: number };
  /** Fortlaufender Ereigniszähler */
  seq: number;
  /** Letzte Ereignisse (Sounds, X, Intro), damit jedes genau einmal abgespielt wird */
  events: GameEvent[];
};

export type SoundSource = "upload" | "server" | "synth" | "missing";

export type Presence = {
  at: number;
  audio: boolean;
  fullscreen: boolean;
  sounds: Partial<Record<string, SoundSource>>;
  /** Zustand des AudioContext am Board (running, suspended, interrupted …) */
  audioState?: string;
  /** Zuletzt gespielter Sound am Board */
  last?: { k: string; src: SoundSource; ago: number } | null;
  /** Was das Board gerade tatsächlich anzeigt */
  view?: { v: number; screen: string; showQ: boolean; round: number };
  /** Browser des Boards */
  browser?: string;
};
