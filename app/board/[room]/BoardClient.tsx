"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Board from "@/components/Board";
import type { GameState } from "@/lib/types";
import { hostBoard, isLocal, type BoardHost, type BoardStatus } from "@/lib/sync";
import { SoundPlayer } from "@/lib/sounds";

export default function BoardClient({ room }: { room: string }) {
  const [state, setState] = useState<GameState | null>(null);
  const [status, setStatus] = useState<BoardStatus>("connecting");
  const [regies, setRegies] = useState(0);
  const host = useRef<BoardHost | null>(null);
  const [ready, setReady] = useState(false);
  const [idle, setIdle] = useState(false);
  const player = useRef<SoundPlayer | null>(null);
  const lastSeq = useRef<number | null>(null);
  const lastV = useRef(0);
  const wake = useRef<WakeLockSentinel | null>(null);
  const stateRef = useRef<GameState | null>(null);
  const [debug, setDebug] = useState(false);
  const [, setTick] = useState(0);

  // Das Board ist die Zentrale: Regie-Geräte verbinden sich direkt hierher
  useEffect(() => {
    player.current ??= new SoundPlayer();
    const h = hostBoard(room, {
      state: (s) => {
        if (s.v < lastV.current && !isLocal(room)) return;
        lastV.current = s.v;
        stateRef.current = s;
        setState(s);
      },
      status: setStatus,
      regies: setRegies,
    });
    host.current = h;
    return () => {
      h.stop();
      host.current = null;
    };
  }, [room]);

  // Sounds: jedes Ereignis genau einmal, alte Ereignisse beim ersten Laden ignorieren
  useEffect(() => {
    if (!state) return;
    if (lastSeq.current === null) {
      lastSeq.current = state.seq;
      return;
    }
    const fresh = state.events.filter((e) => e.seq > (lastSeq.current ?? 0)).sort((a, b) => a.seq - b.seq);
    lastSeq.current = Math.max(lastSeq.current, state.seq);
    const p = player.current;
    if (!p) return;
    for (const e of fresh) {
      if (e.type === "sfx") p.play(e.k);
      if (e.type === "intro") p.intro(e.on);
    }
    // Der Regie sofort melden, was gespielt und angezeigt wird
    if (fresh.length) setTimeout(() => beatRef.current(), 50);
  }, [state]);

  const requestWake = useCallback(async () => {
    try {
      if ("wakeLock" in navigator && !wake.current) {
        wake.current = await navigator.wakeLock.request("screen");
        wake.current.addEventListener("release", () => (wake.current = null));
      }
    } catch {}
  }, []);

  const fullscreen = () => {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(() => {});
  };

  const start = async () => {
    setReady(true);
    fullscreen();
    void requestWake();
    await player.current?.unlock();
    beat();
  };

  // Herzschlag an die Regie: online, Ton freigeschaltet, Soundquellen
  const beat = useCallback(() => {
    const p = player.current;
    const s = stateRef.current;
    host.current?.setPresence({
      audio: !!p?.unlocked,
      fullscreen: !!document.fullscreenElement,
      sounds: { ...(p?.sources ?? {}) },
      audioState: p?.audioState ?? "none",
      last: p?.last ? { k: p.last.k, src: p.last.src, ago: Date.now() - p.last.at } : null,
      view: s ? { v: s.v, screen: s.screen, showQ: s.showQ, round: s.round } : undefined,
      browser: browserName(),
    });
  }, []);
  const beatRef = useRef(beat);
  beatRef.current = beat;

  useEffect(() => {
    beat();
    const t = setInterval(beat, 5000);
    const vis = () => {
      if (document.visibilityState === "visible") {
        void requestWake();
        beat();
      }
    };
    document.addEventListener("visibilitychange", vis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", vis);
    };
  }, [beat, requestWake]);

  // Tastatur: F Vollbild, D Diagnose. Jeder Klick und jede Taste schaltet den Ton erneut frei.
  useEffect(() => {
    const wakeAudio = () => {
      const p = player.current;
      if (ready && p && p.audioState !== "running") void p.unlock().then(() => beatRef.current());
    };
    const onKey = (e: KeyboardEvent) => {
      wakeAudio();
      if (e.key === "f" || e.key === "F") fullscreen();
      if (e.key === "d" || e.key === "D") setDebug((x) => !x);
    };
    addEventListener("keydown", onKey);
    addEventListener("pointerdown", wakeAudio);
    return () => {
      removeEventListener("keydown", onKey);
      removeEventListener("pointerdown", wakeAudio);
    };
  }, [ready]);

  // Diagnose jede Sekunde auffrischen, solange sie offen ist
  useEffect(() => {
    if (!debug) return;
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, [debug]);

  // Mauszeiger nach 2 Sekunden ausblenden
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const move = () => {
      setIdle(false);
      clearTimeout(t);
      t = setTimeout(() => setIdle(true), 2000);
    };
    move();
    addEventListener("mousemove", move);
    return () => {
      removeEventListener("mousemove", move);
      clearTimeout(t);
    };
  }, []);

  const msg =
    status === "taken"
      ? "BOARD LÄUFT SCHON IN EINEM ANDEREN FENSTER"
      : status === "connecting"
        ? "VERBINDE"
        : `WARTE AUF DIE REGIE · RAUM ${room}`;
  const statusLine =
    status === "taken"
      ? "DIESES BOARD IST SCHON IN EINEM ANDEREN FENSTER GEÖFFNET"
      : status === "live"
        ? regies > 0
          ? `${regies} REGIE${regies > 1 ? "N" : ""} VERBUNDEN`
          : "BEREIT, WARTE AUF DIE REGIE"
        : status === "offline"
          ? "KEINE VERBINDUNG ZUM VERMITTLUNGSSERVER"
          : "VERBINDE …";

  return (
    <div className={`board-page${idle && ready ? " nocursor" : ""}`}>
      <Board state={state} message={msg} />
      {!ready && (
        <div className="start-ov" onClick={start} role="button" tabIndex={0} onKeyDown={(e) => e.key === "Enter" && start()}>
          <div className="startbox">
            <div className="h">BEAMER BEREIT?</div>
            <div className="s">KLICKEN, DAMIT TON UND VOLLBILD FUNKTIONIEREN</div>
            <div className="meta">
              {isLocal(room) ? "LOKALER MODUS" : `RAUM ${room} · ${statusLine}`} · F = VOLLBILD ·{" "}
              <a href="/sounds" target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>
                SOUNDS VERWALTEN
              </a>
            </div>
          </div>
        </div>
      )}
      {ready && !isLocal(room) && status === "taken" && <div className="board-msg">{statusLine}</div>}
      {debug && (
        <div className="board-debug">
          <div>DIAGNOSE (TASTE D)</div>
          <div>RAUM {room} · {statusLine}</div>
          <div>
            STAND V{state?.v ?? "-"} · ANSICHT {state?.screen ?? "-"} · FRAGE {state?.showQ ? "SICHTBAR" : "VERDECKT"} · RUNDE {(state?.round ?? 0) + 1}
          </div>
          <div>
            TON {player.current?.unlocked ? "FREIGESCHALTET" : "GESPERRT"} · AUDIO {player.current?.audioState ?? "-"}
          </div>
          <div>
            ZULETZT{" "}
            {player.current?.last
              ? `${player.current.last.k} (${player.current.last.src}) VOR ${Math.round((Date.now() - player.current.last.at) / 1000)} S`
              : "-"}
          </div>
          <div>{browserName()}</div>
        </div>
      )}
    </div>
  );
}

function browserName(): string {
  if (typeof navigator === "undefined") return "";
  const ua = navigator.userAgent;
  const checks: [string, RegExp][] = [
    ["Edge", /Edg\/(\d+)/],
    ["Opera", /OPR\/(\d+)/],
    ["Firefox", /(?:Firefox|FxiOS)\/(\d+)/],
    ["Chrome", /(?:Chrome|CriOS)\/(\d+)/],
    ["Safari", /Version\/(\d+).*Safari/],
  ];
  const hit = checks.map(([n, r]) => [n, ua.match(r)?.[1]] as const).find(([, v]) => v);
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Mac/.test(ua) ? "macOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "";
  return [hit ? `${hit[0]} ${hit[1]}` : "", os].filter(Boolean).join(" · ");
}
