"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Board from "@/components/Board";
import { useConfirm, useToast } from "@/components/ui";
import { emptyCatalog, MAX_ANSWERS, MAX_ROUNDS, newId, parseCatalog, validateCatalog } from "@/lib/catalogs";
import { apply, freshState } from "@/lib/game";
import { deleteCatalog, downloadJson, isBuiltin, loadLibrary, saveCatalog, slug } from "@/lib/library";
import type { Answer, Catalog, Mult, Round } from "@/lib/types";

function move<T>(arr: T[], from: number, to: number): T[] {
  if (to < 0 || to >= arr.length) return arr;
  const out = [...arr];
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}

export default function EditorClient() {
  const [library, setLibrary] = useState<Catalog[]>([]);
  const [cur, setCur] = useState<Catalog | null>(null);
  const [previewRound, setPreviewRound] = useState(0);
  const fileIn = useRef<HTMLInputElement>(null);
  const { confirm, dialog } = useConfirm();
  const { show, toast } = useToast();

  useEffect(() => {
    const lib = loadLibrary();
    setLibrary(lib);
    setCur(lib[lib.length - 1] ?? null);
  }, []);

  const readOnly = !!cur && isBuiltin(cur);

  /** Jede Änderung wird sofort im Browser gespeichert. */
  const update = (c: Catalog) => {
    setCur(c);
    if (isBuiltin(c)) return;
    saveCatalog(c);
    setLibrary(loadLibrary());
  };
  const setRound = (i: number, r: Round) => cur && update({ ...cur, rounds: cur.rounds.map((x, j) => (j === i ? r : x)) });
  const setAnswer = (ri: number, ai: number, a: Answer) => {
    if (!cur) return;
    const r = cur.rounds[ri];
    setRound(ri, { ...r, a: r.a.map((x, j) => (j === ai ? a : x)) });
  };

  const createNew = () => {
    const c = emptyCatalog();
    update(c);
    show("Neuer Katalog angelegt. Alles wird automatisch gespeichert.");
  };

  const duplicate = () => {
    if (!cur) return;
    const c = { ...structuredClone(cur), id: newId(), title: `${cur.title} (Kopie)` };
    update(c);
    show("Kopie angelegt. Du kannst sie jetzt frei bearbeiten.");
  };

  const remove = async () => {
    if (!cur || readOnly) return;
    if (!(await confirm("Katalog löschen?", `„${cur.title}“ wird aus diesem Browser entfernt. Exportiere ihn vorher, wenn du ihn behalten möchtest.`, "Löschen", true))) return;
    deleteCatalog(cur.id);
    const lib = loadLibrary();
    setLibrary(lib);
    setCur(lib[0]);
  };

  const onImport = async (file: File) => {
    try {
      const c = parseCatalog(JSON.parse(await file.text()), file.name.replace(/\.json$/i, ""));
      if (library.some((x) => x.id === c.id)) c.id = newId();
      update(c);
      show(`„${c.title}“ mit ${c.rounds.length} Runden importiert.`);
    } catch (e) {
      show(`Import nicht möglich: ${(e as Error).message}`);
    }
  };

  const hints = useMemo(() => (cur ? validateCatalog(cur) : []), [cur]);

  const preview = useMemo(() => {
    if (!cur || !cur.rounds.length) return null;
    const ri = Math.min(previewRound, cur.rounds.length - 1);
    const filled = { ...cur, rounds: cur.rounds.map((r) => ({ ...r, a: r.a.length ? r.a : [{ text: "", points: 0 }] })) };
    let s = freshState(filled);
    s = { ...s, catalog: filled };
    s = apply(s, { type: "goRound", round: ri });
    s = apply(s, { type: "toggleQ" });
    filled.rounds[ri].a.forEach((_, i) => (s = apply(s, { type: "reveal", i })));
    return s;
  }, [cur, previewRound]);

  return (
    <div className="admin">
      <div className="abar">
        <h1>
          Fragen-Editor
          <small>Kataloge werden in diesem Browser gespeichert</small>
        </h1>
        <button onClick={createNew}>Neuer Katalog</button>
        <button className="link" onClick={() => fileIn.current?.click()}>
          JSON importieren
        </button>
        <Link href="/" className="btn link">
          Zur Startseite
        </Link>
        <input
          ref={fileIn}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void onImport(f);
            e.target.value = "";
          }}
        />
      </div>

      <div className="ed">
        <aside className="stack">
          <div className="panel">
            <h2>Meine Kataloge</h2>
            <div className="lib">
              {library.map((c) => (
                <button key={c.id} className={`item${cur?.id === c.id ? " on" : ""}`} onClick={() => setCur(c)}>
                  <strong>{c.title || "Ohne Titel"}</strong>
                  <span>
                    {c.rounds.length} Runden{isBuiltin(c) ? " · Beispiel" : ""}
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="panel small muted" style={{ lineHeight: 1.6 }}>
            <h2>So geht&apos;s</h2>
            Lege einen Katalog an oder importiere eine JSON-Datei (auch das alte <code>fragen.json</code>). In der Regie wählst du
            ihn unter „Fragenkatalog“ aus. Antworten bitte absteigend nach Nennungen sortieren, höchstens {MAX_ANSWERS} pro Runde.
          </div>
        </aside>

        {cur && (
          <main className="stack">
            <div className="panel">
              <div className="round-head">
                <h3>{readOnly ? "Beispielkatalog (nur lesen)" : "Katalog"}</h3>
                {readOnly ? (
                  <button className="solid" onClick={duplicate}>
                    Als Kopie bearbeiten
                  </button>
                ) : (
                  <button onClick={duplicate}>Duplizieren</button>
                )}
                <button onClick={() => downloadJson(`${slug(cur.title)}.json`, cur)}>Exportieren</button>
                {!readOnly && (
                  <button className="danger" onClick={remove}>
                    Löschen
                  </button>
                )}
              </div>
              <fieldset disabled={readOnly} style={{ border: 0 }}>
                <div className="meta-grid">
                  <div>
                    <label htmlFor="t">Titel (groß auf dem Board)</label>
                    <input id="t" value={cur.title} maxLength={60} onChange={(e) => update({ ...cur, title: e.target.value })} />
                  </div>
                  <div>
                    <label htmlFor="st">Untertitel</label>
                    <input id="st" value={cur.subtitle} maxLength={80} onChange={(e) => update({ ...cur, subtitle: e.target.value })} />
                  </div>
                </div>
              </fieldset>
            </div>

            <div className={`hints${hints.length ? "" : " ok"}`}>
              {hints.length ? hints.map((h, i) => <div key={i}>{h}</div>) : "Alles bereit. Dieser Katalog ist spielbar."}
            </div>

            {preview && (
              <details className="panel">
                <summary>Vorschau auf dem Board</summary>
                <div className="row" style={{ marginBottom: 10 }}>
                  {cur.rounds.map((_, i) => (
                    <button key={i} className={i === Math.min(previewRound, cur.rounds.length - 1) ? "on" : ""} onClick={() => setPreviewRound(i)}>
                      Runde {i + 1}
                    </button>
                  ))}
                </div>
                <div className="preview">
                  <Board state={preview} animate={false} />
                </div>
              </details>
            )}

            <fieldset disabled={readOnly} style={{ border: 0 }} className="stack">
              {cur.rounds.map((r, ri) => (
                <div className="panel round-ed" key={ri}>
                  <div className="round-head">
                    <h3>Runde {ri + 1}</h3>
                    <button title="Nach oben" onClick={() => update({ ...cur, rounds: move(cur.rounds, ri, ri - 1) })} disabled={ri === 0}>
                      ↑
                    </button>
                    <button
                      title="Nach unten"
                      onClick={() => update({ ...cur, rounds: move(cur.rounds, ri, ri + 1) })}
                      disabled={ri === cur.rounds.length - 1}
                    >
                      ↓
                    </button>
                    <button
                      className="danger"
                      disabled={cur.rounds.length <= 1}
                      onClick={async () => {
                        if (await confirm("Runde löschen?", `Runde ${ri + 1} mit allen Antworten wird entfernt.`, "Löschen", true))
                          update({ ...cur, rounds: cur.rounds.filter((_, j) => j !== ri) });
                      }}
                    >
                      Runde löschen
                    </button>
                  </div>
                  <div className="rq">
                    <div>
                      <label htmlFor={`q${ri}`}>Frage</label>
                      <textarea id={`q${ri}`} rows={2} maxLength={300} value={r.q} onChange={(e) => setRound(ri, { ...r, q: e.target.value })} />
                    </div>
                    <div>
                      <label htmlFor={`m${ri}`}>Punkte</label>
                      <select id={`m${ri}`} value={r.mult} onChange={(e) => setRound(ri, { ...r, mult: +e.target.value as Mult })}>
                        <option value={1}>einfach</option>
                        <option value={2}>doppelt</option>
                        <option value={3}>dreifach</option>
                      </select>
                    </div>
                  </div>
                  <div className="arow ahead">
                    <span />
                    <span>Antwort auf dem Board</span>
                    <span>Nennungen</span>
                    <span>Gilt auch (nur Regie)</span>
                    <span />
                  </div>
                  {r.a.map((a, ai) => (
                    <div className="arow" key={ai}>
                      <span className="n">{ai + 1}</span>
                      <input aria-label={`Antwort ${ai + 1}`} value={a.text} maxLength={60} onChange={(e) => setAnswer(ri, ai, { ...a, text: e.target.value })} />
                      <input
                        aria-label={`Nennungen Antwort ${ai + 1}`}
                        type="number"
                        min={0}
                        max={999}
                        inputMode="numeric"
                        value={a.points}
                        onChange={(e) => setAnswer(ri, ai, { ...a, points: Math.max(0, Math.min(999, +e.target.value || 0)) })}
                      />
                      <input
                        className="al-in"
                        aria-label={`Alternative Begriffe Antwort ${ai + 1}`}
                        placeholder="z. B. Begriffe, durch Komma getrennt"
                        value={a.aliases ?? ""}
                        maxLength={500}
                        onChange={(e) => setAnswer(ri, ai, { ...a, aliases: e.target.value })}
                      />
                      <span className="tools">
                        <button title="Nach oben" disabled={ai === 0} onClick={() => setRound(ri, { ...r, a: move(r.a, ai, ai - 1) })}>
                          ↑
                        </button>
                        <button title="Nach unten" disabled={ai === r.a.length - 1} onClick={() => setRound(ri, { ...r, a: move(r.a, ai, ai + 1) })}>
                          ↓
                        </button>
                        <button title="Antwort entfernen" className="danger" onClick={() => setRound(ri, { ...r, a: r.a.filter((_, j) => j !== ai) })}>
                          ✕
                        </button>
                      </span>
                    </div>
                  ))}
                  <div className="row" style={{ marginTop: 8 }}>
                    <button disabled={r.a.length >= MAX_ANSWERS} onClick={() => setRound(ri, { ...r, a: [...r.a, { text: "", points: 0 }] })}>
                      + Antwort
                    </button>
                    <button onClick={() => setRound(ri, { ...r, a: [...r.a].sort((x, y) => y.points - x.points) })}>Nach Nennungen sortieren</button>
                    <span className="small muted">Summe der Nennungen: {r.a.reduce((s, a) => s + a.points, 0)}</span>
                  </div>
                </div>
              ))}
              <button
                className="solid"
                disabled={cur.rounds.length >= MAX_ROUNDS}
                onClick={() =>
                  update({
                    ...cur,
                    rounds: [...cur.rounds, { q: "", mult: 1, a: [{ text: "", points: 0 }, { text: "", points: 0 }, { text: "", points: 0 }] }],
                  })
                }
              >
                + Runde hinzufügen
              </button>
            </fieldset>
          </main>
        )}
      </div>
      {dialog}
      {toast}
    </div>
  );
}
