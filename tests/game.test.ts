import { describe, expect, it } from "vitest";
import { apply, freshState, restore, revealedSum, roundInProgress, winner } from "@/lib/game";
import { DEFAULT_CATALOG, parseCatalog, validateCatalog } from "@/lib/catalogs";

const start = () => apply(freshState(DEFAULT_CATALOG, ["A", "B"]), { type: "goRound", round: 0 });

describe("Spiellogik", () => {
  it("deckt Antworten auf und rechnet den Multiplikator in den Topf", () => {
    let s = apply(freshState(), { type: "goRound", round: 2 }); // Runde 3 ist doppelt
    expect(s.mult).toBe(2);
    s = apply(s, { type: "reveal", i: 0 });
    expect(s.pot).toBe(26 * 2);
    expect(revealedSum(s)).toBe(26);
    expect(s.events.at(-1)).toMatchObject({ type: "sfx", k: "ding" });
  });

  it("spielt bei der letzten Antwort ding und komplett", () => {
    let s = start();
    for (let i = 0; i < 6; i++) s = apply(s, { type: "reveal", i });
    expect(s.events.at(-1)).toMatchObject({ type: "sfx", k: "dingdone" });
  });

  it("deckt den Rest ohne Punkte auf", () => {
    let s = apply(start(), { type: "reveal", i: 0 });
    s = apply(s, { type: "bank", team: 0 });
    s = apply(s, { type: "revealRest" });
    expect(Object.values(s.rev).filter((x) => x === "v")).toHaveLength(5);
    expect(s.teams[0].score).toBe(28);
  });

  it("wechselt nach drei X in den Klau-Modus und zeigt dann ein einzelnes X", () => {
    let s = start();
    s = apply(apply(apply(s, { type: "strike" }), { type: "strike" }), { type: "strike" });
    expect(s.strikes).toBe(3);
    expect(s.steal).toBe(true);
    s = apply(s, { type: "strike" });
    const x = s.events.filter((e) => e.type === "x").at(-1);
    expect(x).toMatchObject({ n: 1 });
    expect(s.strikes).toBe(3);
  });

  it("vergibt den Topf nur einmal", () => {
    let s = apply(start(), { type: "reveal", i: 1 });
    s = apply(s, { type: "bank", team: 1 });
    const again = apply(s, { type: "bank", team: 0 });
    expect(again).toBe(s);
    expect(s.teams[1].score).toBe(18);
    expect(s.bankedPts).toBe(18);
  });

  it("rechnet den Topf beim Ändern des Multiplikators neu", () => {
    let s = apply(start(), { type: "reveal", i: 0 });
    s = apply(s, { type: "setMult", mult: 3 });
    expect(s.pot).toBe(84);
  });

  it("macht Aktionen rückgängig, ohne den Ereigniszähler zurückzudrehen", () => {
    const a = apply(start(), { type: "reveal", i: 0 });
    const b = apply(a, { type: "bank", team: 0 });
    const r = restore(b, a);
    expect(r.teams[0].score).toBe(0);
    expect(r.pot).toBe(28);
    expect(r.seq).toBe(b.seq);
    expect(r.v).toBeGreaterThan(b.v);
  });

  it("erkennt laufende Runden und Sieger", () => {
    let s = start();
    expect(roundInProgress(s)).toBe(false);
    s = apply(s, { type: "strike" });
    expect(roundInProgress(s)).toBe(true);
    expect(winner(s)).toBeNull();
    s = apply(s, { type: "teamScore", team: 1, score: 10 });
    expect(winner(s)).toBe(1);
  });

  it("erhöht die Version nur bei echten Änderungen", () => {
    const s = start();
    expect(apply(s, { type: "goRound", round: 99 })).toBe(s);
    expect(apply(s, { type: "toggleQ" }).v).toBe(s.v + 1);
  });
});

describe("Kataloge", () => {
  it("importiert das alte fragen.json-Format", () => {
    const c = parseCatalog([{ q: "Frage?", mult: 2, a: [["Antwort", 30, "Alias"], ["Zwei", 10, ""]] }], "Alt");
    expect(c.title).toBe("Alt");
    expect(c.rounds[0].mult).toBe(2);
    expect(c.rounds[0].a[0]).toEqual({ text: "Antwort", points: 30, aliases: "Alias" });
  });

  it("weist auf unsortierte Antworten hin", () => {
    const c = parseCatalog({ title: "T", rounds: [{ q: "F", mult: 1, a: [{ text: "a", points: 1 }, { text: "b", points: 5 }] }] });
    expect(validateCatalog(c).join(" ")).toMatch(/absteigend/);
  });

  it("lehnt leere Kataloge ab", () => {
    expect(() => parseCatalog({ rounds: [] })).toThrow();
  });
});
