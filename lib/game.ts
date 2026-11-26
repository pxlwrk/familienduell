import { DEFAULT_CATALOG, cleanCatalog } from "./catalogs";
import type { Catalog, GameEvent, GameState, Mult, Screen, SoundKey } from "./types";

const MAX_EVENTS = 12;
export const INTRO_MS = 44_000;

function roundFields(catalog: Catalog, round: number) {
  return {
    round,
    mult: catalog.rounds[round]?.mult ?? 1,
    rev: {},
    strikes: 0,
    steal: false,
    pot: 0,
    banked: false,
    bankedPts: 0,
    bankedTo: null,
    showQ: false,
  } satisfies Partial<GameState>;
}

export function freshState(catalog: Catalog = DEFAULT_CATALOG, teamNames: [string, string] = ["Team 1", "Team 2"]): GameState {
  const c = cleanCatalog(catalog);
  return {
    v: 1,
    catalog: c,
    teams: [
      { name: teamNames[0], score: 0 },
      { name: teamNames[1], score: 0 },
    ],
    screen: "title",
    ...roundFields(c, 0),
    intro: { on: false, since: 0 },
    seq: 0,
    events: [],
  };
}

export type Action =
  | { type: "reveal"; i: number }
  | { type: "revealRest" }
  | { type: "strike" }
  | { type: "buzz" }
  | { type: "clearX" }
  | { type: "bank"; team: 0 | 1 }
  | { type: "goRound"; round: number }
  | { type: "toggleQ" }
  | { type: "setMult"; mult: Mult }
  | { type: "screen"; screen: Screen }
  | { type: "intro"; on: boolean; now?: number }
  | { type: "testSound"; k: SoundKey }
  | { type: "teamName"; team: 0 | 1; name: string }
  | { type: "teamScore"; team: 0 | 1; score: number }
  | { type: "resetPoints" }
  | { type: "resetAll" }
  | { type: "loadCatalog"; catalog: Catalog };

/** Hängt ein Ereignis an (Sound, X, Intro). Der Zähler steigt immer, auch nach Rückgängig. */
type NewEvent = GameEvent extends infer E ? (E extends GameEvent ? Omit<E, "seq"> : never) : never;

function emit(s: GameState, ev: NewEvent): GameState {
  const seq = s.seq + 1;
  const events = [...s.events, { ...ev, seq } as GameEvent].slice(-MAX_EVENTS);
  return { ...s, seq, events };
}

export function currentRound(s: GameState) {
  return s.catalog.rounds[s.round] ?? s.catalog.rounds[0];
}

/** Summe der aufgedeckten Nennungen (ohne Multiplikator), wie sie das Board anzeigt. */
export function revealedSum(s: GameState): number {
  const r = currentRound(s);
  return r.a.reduce((sum, a, i) => (s.rev[i] ? sum + a.points : sum), 0);
}

export function roundInProgress(s: GameState): boolean {
  return Object.keys(s.rev).length > 0 || s.strikes > 0 || s.pot > 0;
}

export function winner(s: GameState): 0 | 1 | null {
  const [a, b] = s.teams;
  if (a.score === b.score) return null;
  return a.score > b.score ? 0 : 1;
}

function step(s: GameState, a: Action): GameState {
  const R = currentRound(s);
  switch (a.type) {
    case "reveal": {
      const ans = R.a[a.i];
      if (!ans || s.rev[a.i]) return s;
      const scoring = !s.banked;
      const rev = { ...s.rev, [a.i]: scoring ? "s" : "v" } as GameState["rev"];
      const pot = scoring ? s.pot + ans.points * s.mult : s.pot;
      const all = R.a.every((_, j) => rev[j]);
      return emit({ ...s, rev, pot, screen: "game" }, { type: "sfx", k: all ? "dingdone" : "ding" });
    }
    case "revealRest": {
      const rev = { ...s.rev };
      let any = false;
      R.a.forEach((_, i) => {
        if (!rev[i]) {
          rev[i] = "v";
          any = true;
        }
      });
      if (!any) return s;
      return emit({ ...s, rev, screen: "game" }, { type: "sfx", k: "done" });
    }
    case "strike": {
      if (s.steal) {
        // Klau-Versuch daneben: ein einzelnes X
        return emit(emit(s, { type: "x", n: 1 }), { type: "sfx", k: "buzz" });
      }
      const strikes = Math.min(3, s.strikes + 1);
      const next = { ...s, strikes, steal: strikes >= 3 };
      return emit(emit(next, { type: "x", n: strikes }), { type: "sfx", k: "buzz" });
    }
    case "buzz":
      return emit(emit(s, { type: "x", n: 1 }), { type: "sfx", k: "buzz" });
    case "clearX":
      return { ...s, strikes: 0, steal: false };
    case "bank": {
      if (s.banked || s.pot === 0) return s;
      const teams = s.teams.map((t, i) => (i === a.team ? { ...t, score: t.score + s.pot } : t)) as GameState["teams"];
      return emit({ ...s, teams, banked: true, bankedPts: s.pot, bankedTo: a.team, pot: 0 }, { type: "sfx", k: "fan" });
    }
    case "goRound": {
      if (a.round < 0 || a.round >= s.catalog.rounds.length) return s;
      return { ...s, ...roundFields(s.catalog, a.round), screen: "game" };
    }
    case "toggleQ":
      return { ...s, showQ: !s.showQ, screen: "game" };
    case "setMult": {
      const scored = R.a.reduce((sum, ans, i) => (s.rev[i] === "s" ? sum + ans.points : sum), 0);
      return { ...s, mult: a.mult, pot: s.banked ? s.pot : scored * a.mult };
    }
    case "screen": {
      const next = { ...s, screen: a.screen };
      return a.screen === "win" && s.screen !== "win" ? emit(next, { type: "sfx", k: "win" }) : next;
    }
    case "intro":
      return emit({ ...s, intro: { on: a.on, since: a.now ?? Date.now() } }, { type: "intro", on: a.on });
    case "testSound":
      return emit(s, { type: "sfx", k: a.k });
    case "teamName": {
      const teams = s.teams.map((t, i) => (i === a.team ? { ...t, name: a.name.slice(0, 40) } : t)) as GameState["teams"];
      return { ...s, teams };
    }
    case "teamScore": {
      const score = Number.isFinite(a.score) ? Math.max(-9999, Math.min(99999, Math.round(a.score))) : 0;
      const teams = s.teams.map((t, i) => (i === a.team ? { ...t, score } : t)) as GameState["teams"];
      return { ...s, teams };
    }
    case "resetPoints":
      return { ...s, teams: s.teams.map((t) => ({ ...t, score: 0 })) as GameState["teams"], ...roundFields(s.catalog, s.round) };
    case "resetAll": {
      const f = freshState(s.catalog, [s.teams[0].name, s.teams[1].name]);
      return { ...f, seq: s.seq, events: s.events };
    }
    case "loadCatalog": {
      const c = cleanCatalog(a.catalog);
      if (!c.rounds.length) return s;
      return { ...s, catalog: c, ...roundFields(c, 0), screen: "title" };
    }
  }
}

/** Wendet eine Aktion an und erhöht die Versionsnummer, wenn sich etwas geändert hat. */
export function apply(s: GameState, a: Action): GameState {
  const next = step(s, a);
  return next === s ? s : { ...next, v: s.v + 1 };
}

/**
 * Stellt einen früheren Zustand wieder her. Version und Ereigniszähler laufen weiter,
 * damit das Board keine alten Sounds erneut abspielt.
 */
export function restore(current: GameState, previous: GameState): GameState {
  return { ...previous, v: current.v + 1, seq: current.seq, events: current.events };
}

/** Grobe Plausibilitätsprüfung für Zustände, die über die API hereinkommen. */
export function isGameState(x: unknown): x is GameState {
  if (!x || typeof x !== "object") return false;
  const s = x as GameState;
  return (
    typeof s.v === "number" &&
    Array.isArray(s.teams) &&
    s.teams.length === 2 &&
    !!s.catalog &&
    Array.isArray(s.catalog.rounds) &&
    s.catalog.rounds.length > 0 &&
    typeof s.round === "number" &&
    typeof s.seq === "number" &&
    Array.isArray(s.events)
  );
}
