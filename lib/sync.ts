"use client";
import type { GameState, Presence } from "./types";
import { isGameState } from "./game";

/** Raumcode für den lokalen Modus: Regie und Board im selben Browser, ganz ohne Server. */
export const LOCAL_ROOM = "LOKAL";
export const isLocal = (room: string) => room.toUpperCase() === LOCAL_ROOM;

const LS_STATE = "fd:local:state";
const lsGet = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const lsSet = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {}
};

export const adminKeyFor = (room: string) => (isLocal(room) ? "local" : lsGet(`fd:key:${room.toUpperCase()}`));
export const saveAdminKey = (room: string, key: string) => lsSet(`fd:key:${room.toUpperCase()}`, key);
export const rememberRoom = (room: string) => lsSet("fd:lastRoom", room.toUpperCase());
export const lastRoom = () => lsGet("fd:lastRoom");

type LocalMsg = { type: "state"; state: GameState } | { type: "presence"; p: Presence } | { type: "hello" };

let channel: BroadcastChannel | null = null;
function bc(): BroadcastChannel | null {
  if (channel) return channel;
  try {
    channel = new BroadcastChannel("familienduell-lokal");
  } catch {
    channel = null;
  }
  return channel;
}

export function loadLocalState(): GameState | null {
  try {
    const s = JSON.parse(lsGet(LS_STATE) || "null");
    return isGameState(s) ? s : null;
  } catch {
    return null;
  }
}

export type Conn = "connecting" | "live" | "gone";

/** Hört auf Änderungen am Spielstand eines Raums. Gibt eine Abmeldefunktion zurück. */
export function subscribeRoom(room: string, onState: (s: GameState) => void, onConn: (c: Conn) => void, onHello?: () => void): () => void {
  if (isLocal(room)) {
    const ch = bc();
    const onMsg = (e: MessageEvent<LocalMsg>) => {
      if (e.data?.type === "state" && isGameState(e.data.state)) onState(e.data.state);
      if (e.data?.type === "hello") onHello?.();
    };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== LS_STATE || !e.newValue) return;
      try {
        const s = JSON.parse(e.newValue);
        if (isGameState(s)) onState(s);
      } catch {}
    };
    ch?.addEventListener("message", onMsg);
    addEventListener("storage", onStorage);
    const initial = loadLocalState();
    if (initial) onState(initial);
    onConn("live");
    ch?.postMessage({ type: "hello" } satisfies LocalMsg);
    return () => {
      ch?.removeEventListener("message", onMsg);
      removeEventListener("storage", onStorage);
    };
  }

  let stopped = false;
  let es: EventSource | null = null;
  let pollTimer: ReturnType<typeof setTimeout> | null = null;
  let errors = 0;

  const poll = async () => {
    if (stopped) return;
    try {
      const r = await fetch(`/api/room/${room}`, { cache: "no-store" });
      if (r.status === 404) return onConn("gone");
      const j = await r.json();
      if (isGameState(j.state)) {
        onState(j.state);
        onConn("live");
      }
    } catch {
      onConn("connecting");
    }
    pollTimer = setTimeout(poll, 700);
  };

  const open = () => {
    if (stopped) return;
    onConn("connecting");
    es = new EventSource(`/api/room/${room}/stream`);
    es.onmessage = (e) => {
      errors = 0;
      try {
        const s = JSON.parse(e.data);
        if (isGameState(s)) {
          onState(s);
          onConn("live");
        }
      } catch {}
    };
    es.addEventListener("gone", () => {
      es?.close();
      onConn("gone");
    });
    es.onerror = () => {
      errors++;
      if (es?.readyState === EventSource.CLOSED || errors > 6) {
        // Ohne Stream weiter per Abfrage
        es?.close();
        es = null;
        if (!pollTimer) poll();
      } else if (errors > 1) onConn("connecting");
    };
  };

  if (typeof EventSource === "undefined") poll();
  else open();

  return () => {
    stopped = true;
    es?.close();
    if (pollTimer) clearTimeout(pollTimer);
  };
}

/**
 * Schreibt den Spielstand. Es läuft immer höchstens eine Anfrage, danach wird nur
 * noch der neueste Stand gesendet.
 */
export class Publisher {
  private writing = false;
  private pending: GameState | null = null;
  constructor(
    private room: string,
    private onConflict: (server: GameState) => void,
    private onError: (msg: string) => void,
  ) {}

  get busy() {
    return this.writing || !!this.pending;
  }

  publish(state: GameState) {
    if (isLocal(this.room)) {
      lsSet(LS_STATE, JSON.stringify(state));
      bc()?.postMessage({ type: "state", state } satisfies LocalMsg);
      return;
    }
    this.pending = state;
    void this.flush();
  }

  private async flush() {
    if (this.writing || !this.pending) return;
    this.writing = true;
    const s = this.pending;
    this.pending = null;
    try {
      const r = await fetch(`/api/room/${this.room}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", "x-admin-key": adminKeyFor(this.room) ?? "" },
        body: JSON.stringify({ state: s }),
      });
      if (r.status === 409) {
        const j = await r.json();
        if (!this.pending && isGameState(j.state)) this.onConflict(j.state);
      } else if (r.status === 403) this.onError("Dieses Gerät hat keinen gültigen Regie-Schlüssel für den Raum.");
      else if (r.status === 404) this.onError("Der Raum existiert nicht mehr. Bitte lege ein neues Spiel an.");
      else if (!r.ok) throw new Error(String(r.status));
    } catch {
      // Netzwerk weg: später erneut versuchen, sofern nichts Neueres wartet
      await new Promise((res) => setTimeout(res, 400 + Math.random() * 400));
      if (!this.pending) this.pending = s;
    }
    this.writing = false;
    if (this.pending) void this.flush();
  }
}

export async function createRoom(state: GameState): Promise<{ code: string; adminKey: string }> {
  const r = await fetch("/api/room", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ state }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error || "Raum konnte nicht angelegt werden");
  saveAdminKey(j.code, j.adminKey);
  rememberRoom(j.code);
  return j;
}

/* ---------- Präsenz: Board meldet sich regelmäßig bei der Regie ---------- */

export async function sendPresence(room: string, p: Omit<Presence, "at">) {
  if (isLocal(room)) {
    bc()?.postMessage({ type: "presence", p: { ...p, at: Date.now() } } satisfies LocalMsg);
    return;
  }
  try {
    await fetch(`/api/room/${room}/presence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p),
    });
  } catch {}
}

/** Liefert die Präsenz des Boards (oder null, wenn es sich seit 15 s nicht gemeldet hat). */
export function subscribePresence(room: string, cb: (p: Presence | null) => void): () => void {
  let last: Presence | null = null;
  const check = () => cb(last && Date.now() - last.at < 15_000 ? last : null);
  if (isLocal(room)) {
    const ch = bc();
    const onMsg = (e: MessageEvent<LocalMsg>) => {
      if (e.data?.type === "presence") {
        last = e.data.p;
        check();
      }
    };
    ch?.addEventListener("message", onMsg);
    const t = setInterval(check, 3000);
    return () => {
      ch?.removeEventListener("message", onMsg);
      clearInterval(t);
    };
  }
  let stopped = false;
  let timer: ReturnType<typeof setTimeout>;
  const poll = async () => {
    try {
      const r = await fetch(`/api/room/${room}/presence`, { cache: "no-store" });
      const j = await r.json();
      // Uhrzeit des Servers verwenden, damit abweichende Geräteuhren keine Rolle spielen
      last = j.presence ? { ...j.presence, at: Date.now() - (j.now - j.presence.at) } : null;
    } catch {}
    if (!stopped) {
      check();
      timer = setTimeout(poll, 4000);
    }
  };
  poll();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
