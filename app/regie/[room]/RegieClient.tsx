"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import Board from "@/components/Board";
import { useConfirm, useToast } from "@/components/ui";
import { apply, currentRound, freshState, INTRO_MS, restore, roundInProgress, type Action } from "@/lib/game";
import type { Catalog, GameState, Mult, Presence, Screen, SoundKey } from "@/lib/types";
import {
  adminKeyFor,
  isLocal,
  loadLocalState,
  Publisher,
  rememberRoom,
  saveAdminKey,
  subscribePresence,
  subscribeRoom,
  type Conn,
} from "@/lib/sync";
import { loadLibrary } from "@/lib/library";
import { SOUND_LABELS, SOUND_NAMES } from "@/lib/sounds";

const HISTORY = 30;
const SRC_LABEL = { upload: "Upload", server: "Server", synth: "Ersatzton", missing: "fehlt" } as const;

export default function RegieClient({ room }: { room: string }) {
  const local = isLocal(room);
  const [state, setState] = useState<GameState | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const history = useRef<GameState[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [conn, setConn] = useState<Conn>("connecting");
  const [presence, setPresence] = useState<Presence | null>(null);
  const [hasKey, setHasKey] = useState<boolean | null>(null);
  const [qr, setQr] = useState<{ board: string; regie: string; boardUrl: string; regieUrl: string } | null>(null);
  const [library, setLibrary] = useState<Catalog[]>([]);
  const [pickCat, setPickCat] = useState("");
  const [, setTick] = useState(0);
  const { confirm, dialog, open: dialogOpen } = useConfirm();
  const { show, toast } = useToast();
  const pub = useRef<Publisher | null>(null);
  const popup = useRef<Window | null>(null);

  const commit = useCallback((next: GameState) => {
    stateRef.current = next;
    setState(next);
    pub.current?.publish(next);
  }, []);

  // Regie-Schlüssel aus dem Link übernehmen (#k=...), dann aus der Adresszeile entfernen
  useEffect(() => {
    const m = location.hash.match(/k=([\w-]+)/);
    if (m && !local) {
      saveAdminKey(room, m[1]);
      history.current = [];
      window.history.replaceState(null, "", location.pathname);
    }
    setHasKey(!!adminKeyFor(room));
    if (!local) rememberRoom(room);
    setLibrary(loadLibrary());
  }, [room, local]);

  // Verbindung zum Raum
  useEffect(() => {
    if (!hasKey) return;
    pub.current = new Publisher(room);
    if (local && !loadLocalState()) commit(freshState());
    const unsub = subscribeRoom(
      room,
      (s, reject) => {
        const cur = stateRef.current;
        if (!cur || s.v > cur.v || reject || (local && s.v !== cur.v)) {
          stateRef.current = s;
          setState(s);
          if (reject) show("Ein anderes Regie-Gerät war schneller. Der aktuelle Stand wurde übernommen.");
        }
      },
      setConn,
      () => stateRef.current && pub.current?.publish(stateRef.current),
    );
    const unsubP = subscribePresence(room, setPresence);
    return () => {
      unsub();
      unsubP();
    };
  }, [room, local, hasKey, commit, show]);

  const dispatch = useCallback(
    (a: Action, undoable = true) => {
      const cur = stateRef.current;
      if (!cur) return;
      const next = apply(cur, a);
      if (next === cur) return;
      if (undoable) {
        history.current = [...history.current, cur].slice(-HISTORY);
        setCanUndo(true);
      }
      commit(next);
    },
    [commit],
  );

  const undo = useCallback(() => {
    const cur = stateRef.current;
    const prev = history.current.pop();
    setCanUndo(history.current.length > 0);
    if (!cur || !prev) return;
    commit(restore(cur, prev));
    show("Letzte Aktion rückgängig gemacht.");
  }, [commit, show]);

  const goRound = useCallback(
    async (r: number) => {
      const s = stateRef.current;
      if (!s || r < 0 || r >= s.catalog.rounds.length) return;
      if (r === s.round) {
        // Gleiche Runde: nur zum Spielbildschirm wechseln (z. B. vom Titel aus)
        if (s.screen !== "game") dispatch({ type: "screen", screen: "game" });
        return;
      }
      if (roundInProgress(s) && !s.banked) {
        const ok = await confirm(
          "Runde wechseln?",
          `In Runde ${s.round + 1} sind noch ${s.pot} Punkte im Topf, die keinem Team gutgeschrieben wurden. Beim Wechsel wird die Runde zurückgesetzt. Mit „Rückgängig“ kannst du das jederzeit zurückholen.`,
          `Zu Runde ${r + 1}`,
        );
        if (!ok) return;
      }
      dispatch({ type: "goRound", round: r });
    },
    [confirm, dispatch],
  );

  // Tastaturkürzel
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (dialogOpen || qr) return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag && ["INPUT", "SELECT", "TEXTAREA"].includes(tag)) return;
      const s = stateRef.current;
      if (!s) return;
      const k = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && k === "z") {
        e.preventDefault();
        undo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (k >= "1" && k <= "9") dispatch({ type: "reveal", i: +k - 1 });
      else if (k === "x") dispatch({ type: "strike" });
      else if (k === "b") dispatch({ type: "buzz" });
      else if (k === "q") dispatch({ type: "toggleQ" });
      else if (k === "z") undo();
      else if (e.key === "ArrowRight") void goRound(s.round + 1);
      else if (e.key === "ArrowLeft") void goRound(s.round - 1);
      else return;
      e.preventDefault();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [dispatch, undo, goRound, dialogOpen, qr]);

  // Intro-Knopf nach Ablauf des Intros zurücksetzen
  const introOn = !!state?.intro.on && Date.now() - state.intro.since < INTRO_MS;
  useEffect(() => {
    if (!introOn || !state) return;
    const t = setTimeout(() => setTick((x) => x + 1), INTRO_MS - (Date.now() - state.intro.since) + 50);
    return () => clearTimeout(t);
  }, [introOn, state]);

  const openBoard = () => {
    const url = `${location.origin}/board/${room}`;
    popup.current = window.open(url, `fd-board-${room}`, "width=1280,height=720");
    if (local) setTimeout(() => stateRef.current && pub.current?.publish(stateRef.current), 900);
  };

  const showQr = async () => {
    const boardUrl = `${location.origin}/board/${room}`;
    const regieUrl = `${location.origin}/regie/${room}#k=${adminKeyFor(room)}`;
    const opts = { margin: 1, width: 360, color: { dark: "#141a4a", light: "#ffffff" } };
    setQr({ boardUrl, regieUrl, board: await QRCode.toDataURL(boardUrl, opts), regie: await QRCode.toDataURL(regieUrl, opts) });
  };

  const copy = async (t: string) => {
    try {
      await navigator.clipboard.writeText(t);
      show("Link kopiert.");
    } catch {
      show("Kopieren nicht möglich. Bitte den Link markieren und kopieren.");
    }
  };

  const loadCat = async () => {
    const c = library.find((x) => x.id === pickCat);
    if (!c) return;
    const ok = await confirm(
      "Fragenkatalog laden?",
      `„${c.title}“ mit ${c.rounds.length} Runden wird geladen. Die laufende Runde beginnt von vorn, Teamnamen und Punktestand bleiben erhalten.`,
      "Katalog laden",
    );
    if (ok) {
      dispatch({ type: "loadCatalog", catalog: c });
      show(`„${c.title}“ ist geladen.`);
    }
  };

  const boardPill = useMemo(() => {
    if (!presence) return { cls: "bad", text: "Board offline" };
    if (!presence.audio) return { cls: "warn", text: "Board: Ton noch nicht freigeschaltet" };
    return { cls: "ok", text: "Board bereit" };
  }, [presence]);

  if (hasKey === false) {
    return (
      <div className="admin">
        <div className="locked panel">
          <h2>Regie für Raum {room}</h2>
          <p style={{ lineHeight: 1.6, marginBottom: 14 }}>
            Dieses Gerät ist noch nicht als Regie für den Raum freigeschaltet. Öffne in der bestehenden Regie den Punkt
            „Geräte verbinden“ und scanne dort den QR-Code „Regie“. So kommt der Schlüssel sicher auf dieses Gerät.
          </p>
          <div className="row">
            <Link className="btn solid" href={`/board/${room}`}>
              Stattdessen als Board öffnen
            </Link>
            <Link className="btn" href="/">
              Zur Startseite
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="admin">
        <div className="locked panel">
          <h2>Regie für Raum {room}</h2>
          <p style={{ lineHeight: 1.6 }}>
            {conn === "denied"
              ? "Das Board dieses Raums gehört zu einer anderen Regie. Bitte scanne in der bestehenden Regie den QR-Code „Regie“."
              : "Warte auf das Board … Sobald das Board am Beamer geöffnet ist, wird der aktuelle Spielstand übernommen."}
          </p>
        </div>
      </div>
    );
  }

  const R = currentRound(state);
  const screens: [Screen, string][] = [
    ["title", "Titel"],
    ["game", "Spiel"],
    ["win", "Sieger"],
  ];
  const tests: [SoundKey, string][] = [
    ["ding", "Ding"],
    ["buzz", "Buzzer"],
    ["done", "Komplett"],
    ["fan", "Punkte"],
    ["win", "Sieger"],
  ];

  return (
    <div className="admin">
      <div className="abar">
        <h1>
          Regie: {state.catalog.title}
          <small>{local ? "Lokaler Modus (Regie und Board im selben Browser)" : "Familienduell"}</small>
        </h1>
        {!local && <span className="code" title="Raumcode">{room}</span>}
        <div className="pills">
          <span className={`pill ${conn === "live" ? "ok" : conn === "denied" ? "bad" : "warn"}`}>
            {conn === "live" ? (local ? "Lokal" : "Mit Board verbunden") : conn === "denied" ? "Kein Zugriff" : "Suche Board …"}
          </span>
          <span className={`pill ${boardPill.cls}`}>{boardPill.text}</span>
        </div>
        <button onClick={undo} disabled={!canUndo} title="Letzte Aktion rückgängig (Z)">
          ↶ Rückgängig
        </button>
        <button onClick={openBoard}>Board öffnen</button>
        {!local && (
          <button onClick={showQr} className="link">
            Geräte verbinden
          </button>
        )}
        <Link href="/fragen" className="btn link hide-m" target="_blank">
          Fragen-Editor
        </Link>
      </div>

      {conn === "denied" && !local && (
        <div className="steal-hint" style={{ margin: "12px 20px 0" }}>
          <strong>Kein Zugriff aufs Board.</strong> Das Board dieses Raums hat bereits eine andere Regie. Öffne die Regie über den
          QR-Code „Regie“ der bestehenden Regie oder lege ein neues Spiel an.
        </div>
      )}
      <div className="awrap">
        <div className="stack">
          <div className="panel">
            <h2>Runde</h2>
            <div className="rounds">
              {state.catalog.rounds.map((r, i) => (
                <button key={i} className={i === state.round ? "on" : ""} onClick={() => goRound(i)}>
                  Runde {i + 1}
                  {r.mult > 1 ? ` ×${r.mult}` : ""}
                </button>
              ))}
            </div>
            <div className="qrow">
              <div className="qt">
                {R.q}
                {presence?.view && presence.view.screen === "game" && (
                  <div className="small muted" style={{ fontWeight: 400, marginTop: 4 }}>
                    Am Board: Frage {presence.view.showQ ? "sichtbar" : "verdeckt"}
                  </div>
                )}
              </div>
              <button className={state.showQ ? "on" : ""} onClick={() => dispatch({ type: "toggleQ" })}>
                {state.showQ ? "Frage verbergen" : "Frage zeigen"}
              </button>
            </div>
            <div className="row" style={{ marginBottom: 8 }}>
              <label htmlFor="mult">Punkte:</label>
              <select
                id="mult"
                style={{ width: "auto" }}
                value={state.mult}
                onChange={(e) => dispatch({ type: "setMult", mult: +e.target.value as Mult })}
              >
                <option value={1}>einfach</option>
                <option value={2}>doppelt</option>
                <option value={3}>dreifach</option>
              </select>
              <button onClick={() => dispatch({ type: "revealRest" })}>Rest aufdecken</button>
            </div>
            <div>
              {R.a.map((a, i) => {
                const st = state.rev[i];
                return (
                  <button
                    key={i}
                    className={`ans ${st === "s" ? "scored" : st === "v" ? "shown" : ""}`}
                    disabled={!!st}
                    onClick={() => dispatch({ type: "reveal", i })}
                  >
                    <span className="n">{i + 1}</span>
                    <span>
                      <span className="l">{a.text}</span>
                      {a.aliases && <span className="al">{a.aliases}</span>}
                    </span>
                    <span className="p">{a.points}</span>
                    <span className="go">{st ? "✓" : "Aufdecken"}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <details className="panel" open>
            <summary>Board-Vorschau</summary>
            <div className="preview">
              <Board state={state} animate={false} />
            </div>
          </details>
        </div>

        <div className="stack">
          <div className="panel ctl">
            <div className="potbox">
              <div>
                <h2>Punkte in der Runde</h2>
                <div className="big">{state.banked ? `vergeben (${state.bankedPts})` : state.pot}</div>
              </div>
              <div className="xs" aria-label={`${state.strikes} Fehler`}>
                {"X".repeat(state.strikes)}
              </div>
            </div>
            {state.steal && !state.banked && (
              <div className="steal-hint">
                <strong>Klau-Chance!</strong> Das andere Team darf eine Antwort nennen. Ein Fehler zeigt jetzt ein einzelnes X.
              </div>
            )}
            <div className="row">
              <button className="danger solid" style={{ flex: 2 }} onClick={() => dispatch({ type: "strike" })}>
                Falsch (X)
              </button>
              <button className="danger" style={{ flex: 1 }} onClick={() => dispatch({ type: "buzz" })}>
                Nur Buzzer
              </button>
            </div>
          </div>

          <div className="panel">
            <h2>Punkte vergeben</h2>
            <div className="bank">
              {([0, 1] as const).map((t) => (
                <button key={t} className="solid" disabled={state.banked || state.pot === 0} onClick={() => dispatch({ type: "bank", team: t })}>
                  Punkte an {state.teams[t].name}
                </button>
              ))}
            </div>
            <div className="row" style={{ marginTop: 8 }}>
              <button onClick={() => dispatch({ type: "clearX" })} disabled={!state.strikes}>
                X zurücksetzen
              </button>
            </div>
          </div>

          <div className="panel teams">
            <h2>Teams und Punktestand</h2>
            {([0, 1] as const).map((t) => (
              <div className="t" key={t}>
                <input
                  aria-label={`Name Team ${t + 1}`}
                  value={state.teams[t].name}
                  maxLength={40}
                  onChange={(e) => dispatch({ type: "teamName", team: t, name: e.target.value }, false)}
                />
                <input
                  aria-label={`Punkte Team ${t + 1}`}
                  type="number"
                  inputMode="numeric"
                  value={state.teams[t].score}
                  onChange={(e) => dispatch({ type: "teamScore", team: t, score: +e.target.value || 0 })}
                />
              </div>
            ))}
            <button
              className="danger"
              style={{ width: "100%", marginTop: 4 }}
              onClick={async () => {
                if (await confirm("Alle Punkte auf 0 setzen?", "Beide Teams starten wieder bei null, die aktuelle Runde beginnt von vorn.", "Auf 0 setzen", true))
                  dispatch({ type: "resetPoints" });
              }}
            >
              Alle Punkte auf 0 setzen
            </button>
          </div>

          <div className="panel">
            <h2>Board zeigt</h2>
            <div className="row">
              {screens.map(([k, l]) => (
                <button key={k} className={state.screen === k ? "on" : ""} onClick={() => dispatch({ type: "screen", screen: k })}>
                  {l}
                </button>
              ))}
              <button className="solid" onClick={() => dispatch({ type: "intro", on: !introOn })}>
                {introOn ? "Intro stoppen" : "Intro abspielen"}
              </button>
            </div>
          </div>

          <div className="panel">
            <h2>Ton testen (läuft am Board)</h2>
            <div className="row">
              {tests.map(([k, l]) => (
                <button key={k} onClick={() => dispatch({ type: "testSound", k }, false)}>
                  {l}
                </button>
              ))}
            </div>
            {presence ? (
              <>
                <div className="snd-list">
                  <FragmentRow
                    label="Ton am Board"
                    value={
                      !presence.audio
                        ? "gesperrt: „Beamer bereit?“ anklicken"
                        : presence.audioState === "running"
                          ? "aktiv"
                          : `pausiert (${presence.audioState ?? "?"}): einmal aufs Board klicken`
                    }
                  />
                  <FragmentRow
                    label="Zuletzt gespielt"
                    value={
                      presence.last
                        ? `${SOUND_LABELS[presence.last.k as keyof typeof SOUND_LABELS] ?? presence.last.k} · ${SRC_LABEL[presence.last.src]} · vor ${Math.max(0, Math.round((presence.last.ago + Date.now() - presence.at) / 1000))} s`
                        : "noch nichts"
                    }
                  />
                  {presence.browser && <FragmentRow label="Browser am Board" value={presence.browser} />}
                </div>
                <div className="snd-list">
                  {SOUND_NAMES.map((n) => (
                    <FragmentRow key={n} label={SOUND_LABELS[n]} value={presence.sounds[n] ? SRC_LABEL[presence.sounds[n]!] : "wird geladen"} />
                  ))}
                </div>
              </>
            ) : (
              <p className="small muted" style={{ marginTop: 10 }}>
                Sobald das Board geöffnet ist, siehst du hier, welche Sounds dort bereitstehen.
              </p>
            )}
          </div>

          <div className="panel">
            <h2>Fragenkatalog</h2>
            <p className="small muted" style={{ marginBottom: 8 }}>
              Aktuell: <strong>{state.catalog.title}</strong> ({state.catalog.rounds.length} Runden)
            </p>
            <div className="row">
              <select value={pickCat} onChange={(e) => setPickCat(e.target.value)} style={{ flex: 1, minWidth: 160 }} onFocus={() => setLibrary(loadLibrary())}>
                <option value="">Katalog wählen …</option>
                {library.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.rounds.length} Runden)
                  </option>
                ))}
              </select>
              <button onClick={loadCat} disabled={!pickCat}>
                Laden
              </button>
            </div>
            <p className="small" style={{ marginTop: 8 }}>
              <Link href="/fragen" target="_blank">
                Eigene Fragen im Editor anlegen
              </Link>
            </p>
          </div>

          <div className="panel">
            <h2>Neustart</h2>
            <button
              className="danger"
              onClick={async () => {
                if (await confirm("Spiel komplett zurücksetzen?", "Punkte, Runden und Anzeige starten von vorn. Teamnamen und Fragenkatalog bleiben erhalten.", "Zurücksetzen", true))
                  dispatch({ type: "resetAll" });
              }}
            >
              Spiel komplett zurücksetzen
            </button>
          </div>

          <div className="panel keys">
            <h2>Tastatur</h2>
            <kbd>1</kbd> bis <kbd>9</kbd> Antwort aufdecken
            <br />
            <kbd>X</kbd> falsch, <kbd>B</kbd> nur Buzzer
            <br />
            <kbd>Q</kbd> Frage zeigen oder verbergen
            <br />
            <kbd>←</kbd> <kbd>→</kbd> Runde wechseln
            <br />
            <kbd>Z</kbd> rückgängig
          </div>
        </div>
      </div>

      {qr && (
        <div className="dlg-back" onClick={() => setQr(null)}>
          <div className="dlg wide" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>Geräte verbinden</h3>
            <p className="small">
              Raumcode <span className="code">{room}</span>. Scanne den passenden Code mit dem Gerät, das mitspielen soll.
            </p>
            <div className="qrgrid">
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr.board} alt="QR-Code für das Board" />
                <figcaption>
                  <strong>Board</strong> für Laptop oder Smart-TV am Beamer
                  <br />
                  <code>{qr.boardUrl}</code>
                  <br />
                  <button className="ghost" onClick={() => copy(qr.boardUrl)}>
                    Link kopieren
                  </button>
                </figcaption>
              </figure>
              <figure>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={qr.regie} alt="QR-Code für eine weitere Regie" />
                <figcaption>
                  <strong>Regie</strong> zum Steuern, zum Beispiel per Smartphone. Enthält den Schlüssel, bitte nur an die
                  Spielleitung geben.
                  <br />
                  <button className="ghost" onClick={() => copy(qr.regieUrl)}>
                    Link kopieren
                  </button>
                </figcaption>
              </figure>
            </div>
            <div className="row">
              <button className="solid" onClick={() => setQr(null)}>
                Fertig
              </button>
            </div>
          </div>
        </div>
      )}
      {dialog}
      {toast}
    </div>
  );
}

function FragmentRow({ label, value }: { label: string; value: string }) {
  return (
    <>
      <span>{label}</span>
      <span className="src">{value}</span>
    </>
  );
}
