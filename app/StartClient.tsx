"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Board from "@/components/Board";
import { apply, freshState } from "@/lib/game";
import { DEFAULT_CATALOG } from "@/lib/catalogs";
import type { Catalog } from "@/lib/types";
import { createRoom, lastRoom, LOCAL_ROOM, Publisher } from "@/lib/sync";
import { loadLibrary } from "@/lib/library";

/** Beispielzustand für die Vorschau auf der Startseite */
function demoState() {
  let s = freshState(DEFAULT_CATALOG, ["Die Kaffeetassen", "Team Agenda"]);
  s = apply(s, { type: "goRound", round: 0 });
  s = apply(s, { type: "toggleQ" });
  s = apply(s, { type: "reveal", i: 0 });
  s = apply(s, { type: "reveal", i: 2 });
  s = apply(s, { type: "strike" });
  s = apply(s, { type: "teamScore", team: 0, score: 84 });
  s = apply(s, { type: "teamScore", team: 1, score: 112 });
  return s;
}

export default function StartClient() {
  const router = useRouter();
  const [library, setLibrary] = useState<Catalog[]>([DEFAULT_CATALOG]);
  const [catId, setCatId] = useState(DEFAULT_CATALOG.id);
  const [teamA, setTeamA] = useState("Team 1");
  const [teamB, setTeamB] = useState("Team 2");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [health, setHealth] = useState<{ store: string; vercel: boolean } | null>(null);
  const demo = useMemo(demoState, []);

  useEffect(() => {
    setLibrary(loadLibrary());
    const lr = lastRoom();
    if (lr) setCode(lr);
    fetch("/api/health")
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => {});
  }, []);

  const initial = () => {
    const cat = library.find((c) => c.id === catId) ?? DEFAULT_CATALOG;
    return freshState(cat, [teamA.trim() || "Team 1", teamB.trim() || "Team 2"]);
  };

  const create = async () => {
    setBusy(true);
    setErr(null);
    try {
      const { code, adminKey } = await createRoom(initial());
      router.push(`/regie/${code}#k=${adminKey}`);
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  };

  const startLocal = () => {
    new Publisher(LOCAL_ROOM, () => {}, () => {}).publish(initial());
    router.push(`/regie/${LOCAL_ROOM}`);
  };

  const cleanCode = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);

  return (
    <div className="start">
      <section className="start-hero">
        <div>
          <h1>
            Das <span>Familienduell</span>
            <br />
            für eure Feier
          </h1>
          <p>
            Zwei Teams raten, was 100 Leute gesagt haben. Die Spielleitung steuert alles bequem vom Smartphone, der Beamer zeigt
            das Board im Look der TV-Show. Einfach Spiel anlegen, Board öffnen und los geht&apos;s.
          </p>
        </div>
        <div className="preview" aria-hidden="true">
          <Board state={demo} animate={false} />
        </div>
      </section>

      {health && health.store === "memory" && health.vercel && (
        <div className="notice">
          <strong>Hinweis:</strong> Es ist noch keine Upstash-Redis-Datenbank verbunden. Damit Regie und Board zuverlässig über
          mehrere Geräte zusammenspielen, verbinde bitte Upstash Redis in deinem Vercel-Projekt (Anleitung in{" "}
          <code>docs/deployment.md</code>). Der lokale Modus funktioniert schon jetzt.
        </div>
      )}

      <section className="cards">
        <div className="card">
          <h2>Neues Spiel</h2>
          <p>Lege einen Spielraum an. Du landest direkt in der Regie und kannst von dort das Board und weitere Geräte verbinden.</p>
          <label htmlFor="cat">Fragenkatalog</label>
          <select id="cat" value={catId} onChange={(e) => setCatId(e.target.value)}>
            {library.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.rounds.length} Runden)
              </option>
            ))}
          </select>
          <label>Teams</label>
          <div className="row" style={{ flexWrap: "nowrap" }}>
            <input aria-label="Name Team 1" value={teamA} onChange={(e) => setTeamA(e.target.value)} maxLength={40} />
            <input aria-label="Name Team 2" value={teamB} onChange={(e) => setTeamB(e.target.value)} maxLength={40} />
          </div>
          <div className="grow" />
          {err && <p style={{ color: "var(--red-ink)" }}>{err}</p>}
          <button className="solid" onClick={create} disabled={busy}>
            {busy ? "Wird angelegt …" : "Spiel anlegen"}
          </button>
        </div>

        <div className="card">
          <h2>Spiel beitreten</h2>
          <p>Gib den Raumcode ein, den die Regie oben anzeigt, und öffne auf diesem Gerät das Board für den Beamer.</p>
          <label htmlFor="code">Raumcode</label>
          <input id="code" className="codein" value={cleanCode} onChange={(e) => setCode(e.target.value)} placeholder="ABCD" autoComplete="off" />
          <div className="grow" />
          <button className="solid" disabled={cleanCode.length < 4} onClick={() => router.push(`/board/${cleanCode}`)}>
            Als Board öffnen
          </button>
          <button disabled={cleanCode.length < 4} onClick={() => router.push(`/regie/${cleanCode}`)}>
            Als Regie öffnen
          </button>
        </div>

        <div className="card">
          <h2>Lokaler Modus</h2>
          <p>
            Ein Laptop, zwei Fenster: Regie und Board laufen im selben Browser, ganz ohne Datenbank. Ideal, wenn du den Laptop
            selbst bedienst. Nutzt Katalog und Teams aus „Neues Spiel“.
          </p>
          <div className="grow" />
          <button onClick={startLocal}>Lokal starten</button>
        </div>
      </section>

      <footer className="start-foot">
        <Link href="/fragen">Fragen-Editor</Link>
        <Link href="/sounds">Sounds verwalten</Link>
        <a href="https://github.com/pxlwrk/familienduell#readme" target="_blank" rel="noreferrer">
          Anleitung
        </a>
      </footer>
    </div>
  );
}
