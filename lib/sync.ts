"use client";
import type { DataConnection, Peer } from "peerjs";
import type { GameState, Presence } from "./types";
import { isGameState } from "./game";
import { boardPeerId, createPeer } from "./peer";

/**
 * Synchronisation zwischen Regie und Board.
 *
 * Online: WebRTC über PeerJS. Das Board ist die Zentrale. Es meldet sich unter einer festen ID
 * an, Regie-Geräte verbinden sich direkt damit und schicken neue Spielstände. Das Board speichert
 * den Stand und verteilt ihn an alle verbundenen Regien.
 *
 * Lokal (Raum LOKAL): BroadcastChannel und localStorage zwischen Fenstern desselben Browsers.
 */
export const LOCAL_ROOM = "LOKAL";
export const isLocal = (room: string) => room.toUpperCase() === LOCAL_ROOM;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_LENGTH = 6;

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
function lsState(k: string): GameState | null {
  try {
    const s = JSON.parse(lsGet(k) || "null");
    return isGameState(s) ? s : null;
  } catch {
    return null;
  }
}

export const adminKeyFor = (room: string) => (isLocal(room) ? "local" : lsGet(`fd:key:${room.toUpperCase()}`));
export const saveAdminKey = (room: string, key: string) => lsSet(`fd:key:${room.toUpperCase()}`, key);
export const rememberRoom = (room: string) => lsSet("fd:lastRoom", room.toUpperCase());
export const lastRoom = () => lsGet("fd:lastRoom");

const LS_LOCAL = "fd:local:state";
const lsRegie = (room: string) => `fd:regie:${room.toUpperCase()}`;
const lsBoard = (room: string) => `fd:board:${room.toUpperCase()}`;

export const loadLocalState = () => lsState(LS_LOCAL);

export type Conn = "connecting" | "live" | "denied";

/* ===================================================================
   Nachrichten zwischen Regie und Board
   =================================================================== */
type ToBoard = { t: "hello"; key: string } | { t: "state"; key: string; state: GameState };
type ToRegie =
  | { t: "welcome"; state: GameState | null }
  | { t: "state"; state: GameState; reject?: boolean }
  | { t: "presence"; p: Omit<Presence, "at"> }
  | { t: "denied" };

/* ===================================================================
   Regie: Verbindung zum Board
   =================================================================== */
class RegieLink {
  private peer: Peer | null = null;
  private conn: DataConnection | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;
  private users = 0;
  status: Conn = "connecting";
  presence: Presence | null = null;
  stateListeners = new Set<(s: GameState, reject: boolean) => void>();
  connListeners = new Set<(c: Conn) => void>();
  presenceListeners = new Set<(p: Presence | null) => void>();

  constructor(private room: string) {}

  acquire() {
    this.users++;
    if (this.users === 1) {
      this.stopped = false;
      void this.start();
    }
  }

  release() {
    this.users--;
    if (this.users > 0) return;
    this.stopped = true;
    if (this.timer) clearTimeout(this.timer);
    this.conn?.close();
    this.peer?.destroy();
    this.peer = null;
    this.conn = null;
  }

  private setStatus(c: Conn) {
    this.status = c;
    this.connListeners.forEach((f) => f(c));
  }

  private setPresence(p: Presence | null) {
    this.presence = p;
    this.presenceListeners.forEach((f) => f(p));
  }

  private retry(ms = 2500) {
    if (this.stopped || this.status === "denied") return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.connect(), ms);
  }

  private async start() {
    try {
      this.peer = await createPeer();
    } catch {
      return this.retry(4000);
    }
    if (this.stopped) return this.peer.destroy();
    this.peer.on("open", () => this.connect());
    this.peer.on("disconnected", () => {
      // Verbindung zum Vermittlungsserver verloren: neu anmelden, die Direktverbindung bleibt bestehen
      if (!this.stopped) setTimeout(() => this.peer && !this.peer.destroyed && this.peer.reconnect(), 1500);
    });
    this.peer.on("error", (err) => {
      if (this.stopped) return;
      const type = (err as { type?: string }).type;
      // peer-unavailable: Das Board ist (noch) nicht geöffnet
      if (type === "peer-unavailable") {
        this.setStatus("connecting");
        this.setPresence(null);
        this.retry(3000);
      } else if (type === "network" || type === "server-error" || type === "socket-error" || type === "socket-closed") {
        this.retry(4000);
      }
    });
  }

  private connect() {
    if (this.stopped || !this.peer || this.peer.destroyed) return;
    if (this.peer.disconnected) {
      this.peer.reconnect();
      return this.retry(3000);
    }
    if (this.conn?.open) return;
    this.conn?.close();
    const conn = this.peer.connect(boardPeerId(this.room), { reliable: true, serialization: "json" });
    this.conn = conn;
    let opened = false;
    const failTimer = setTimeout(() => {
      if (!opened) {
        conn.close();
        this.retry(500);
      }
    }, 12_000);
    conn.on("open", () => {
      opened = true;
      clearTimeout(failTimer);
      conn.send({ t: "hello", key: adminKeyFor(this.room) ?? "" } satisfies ToBoard);
    });
    conn.on("data", (raw) => this.onData(raw as ToRegie));
    conn.on("close", () => {
      clearTimeout(failTimer);
      if (this.conn !== conn) return;
      this.conn = null;
      this.setPresence(null);
      if (this.status !== "denied") this.setStatus("connecting");
      this.retry(1500);
    });
    conn.on("error", () => {
      clearTimeout(failTimer);
      conn.close();
    });
  }

  private onData(msg: ToRegie) {
    if (!msg || typeof msg !== "object") return;
    if (msg.t === "denied") {
      this.setStatus("denied");
      this.conn?.close();
      return;
    }
    if (msg.t === "welcome") {
      this.setStatus("live");
      const mine = lsState(lsRegie(this.room));
      if (msg.state && isGameState(msg.state) && (!mine || msg.state.v > mine.v)) {
        lsSet(lsRegie(this.room), JSON.stringify(msg.state));
        this.stateListeners.forEach((f) => f(msg.state!, false));
      } else if (mine) this.send(mine);
      return;
    }
    if (msg.t === "state" && isGameState(msg.state)) {
      lsSet(lsRegie(this.room), JSON.stringify(msg.state));
      this.stateListeners.forEach((f) => f(msg.state, !!msg.reject));
      return;
    }
    if (msg.t === "presence" && msg.p) {
      // Empfangszeit statt Uhr des Boards, damit abweichende Geräteuhren keine Rolle spielen
      this.setPresence({ ...msg.p, at: Date.now() });
    }
  }

  send(state: GameState) {
    if (this.conn?.open && this.status === "live") {
      this.conn.send({ t: "state", key: adminKeyFor(this.room) ?? "", state } satisfies ToBoard);
    }
  }
}

const links = new Map<string, RegieLink>();
function link(room: string): RegieLink {
  const r = room.toUpperCase();
  let l = links.get(r);
  if (!l) links.set(r, (l = new RegieLink(r)));
  return l;
}

/* ---------- Lokaler Modus ---------- */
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

function subscribeLocal(onState: (s: GameState) => void, onConn: (c: Conn) => void, onHello?: () => void) {
  const ch = bc();
  const onMsg = (e: MessageEvent<LocalMsg>) => {
    if (e.data?.type === "state" && isGameState(e.data.state)) onState(e.data.state);
    if (e.data?.type === "hello") onHello?.();
  };
  const onStorage = (e: StorageEvent) => {
    if (e.key !== LS_LOCAL || !e.newValue) return;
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

/* ===================================================================
   Öffentliche Schnittstelle für die Regie
   =================================================================== */

/**
 * Hört auf Spielstände. `onState` erhält zusätzlich `reject = true`, wenn das Board eine Änderung
 * abgelehnt hat, weil ein anderes Regie-Gerät schneller war.
 */
export function subscribeRoom(
  room: string,
  onState: (s: GameState, reject?: boolean) => void,
  onConn: (c: Conn) => void,
  onHello?: () => void,
): () => void {
  if (isLocal(room)) return subscribeLocal(onState, onConn, onHello);
  const l = link(room);
  const initial = lsState(lsRegie(room));
  if (initial) onState(initial);
  l.stateListeners.add(onState);
  l.connListeners.add(onConn);
  onConn(l.status);
  l.acquire();
  return () => {
    l.stateListeners.delete(onState);
    l.connListeners.delete(onConn);
    l.release();
  };
}

/** Schreibt den Spielstand: sofort lokal speichern, ans Board schicken, sobald es verbunden ist. */
export class Publisher {
  constructor(private room: string) {}

  publish(state: GameState) {
    if (isLocal(this.room)) {
      lsSet(LS_LOCAL, JSON.stringify(state));
      bc()?.postMessage({ type: "state", state } satisfies LocalMsg);
      return;
    }
    lsSet(lsRegie(this.room), JSON.stringify(state));
    link(this.room).send(state);
  }
}

function randomCode(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/** Legt einen Raum an. Code und Regie-Schlüssel entstehen im Browser, es gibt keinen Server. */
export async function createRoom(state: GameState): Promise<{ code: string; adminKey: string }> {
  const code = randomCode();
  const adminKey = crypto.randomUUID();
  saveAdminKey(code, adminKey);
  rememberRoom(code);
  lsSet(lsRegie(code), JSON.stringify(state));
  return { code, adminKey };
}

/** Präsenz des Boards (oder null, wenn es nicht verbunden ist bzw. sich seit 15 s nicht gemeldet hat). */
export function subscribePresence(room: string, cb: (p: Presence | null) => void): () => void {
  let last: Presence | null = null;
  const check = () => cb(last && Date.now() - last.at < 15_000 ? last : null);
  const t = setInterval(check, 3000);
  if (isLocal(room)) {
    const ch = bc();
    const onMsg = (e: MessageEvent<LocalMsg>) => {
      if (e.data?.type === "presence") {
        last = { ...e.data.p, at: Date.now() };
        check();
      }
    };
    ch?.addEventListener("message", onMsg);
    return () => {
      ch?.removeEventListener("message", onMsg);
      clearInterval(t);
    };
  }
  const l = link(room);
  const on = (p: Presence | null) => {
    last = p;
    check();
  };
  l.presenceListeners.add(on);
  on(l.presence);
  return () => {
    l.presenceListeners.delete(on);
    clearInterval(t);
  };
}

/* ===================================================================
   Board: Zentrale des Raums
   =================================================================== */

export type BoardStatus = "connecting" | "live" | "taken" | "offline";

type Stored = { state: GameState | null; key: string | null };

export type BoardHost = {
  setPresence(p: Omit<Presence, "at">): void;
  stop(): void;
};

/**
 * Meldet das Board unter der festen ID des Raums an und nimmt Regie-Verbindungen an.
 * Im lokalen Modus läuft alles über den BroadcastChannel.
 */
export function hostBoard(
  room: string,
  on: { state: (s: GameState) => void; status: (s: BoardStatus) => void; regies: (n: number) => void },
): BoardHost {
  if (isLocal(room)) {
    const unsub = subscribeLocal(on.state, () => on.status("live"));
    on.regies(1);
    return {
      setPresence: (p) => bc()?.postMessage({ type: "presence", p: { ...p, at: Date.now() } } satisfies LocalMsg),
      stop: unsub,
    };
  }

  let stored: Stored = { state: null, key: null };
  try {
    const raw = JSON.parse(lsGet(lsBoard(room)) || "null") as Stored | null;
    if (raw && (raw.state === null || isGameState(raw.state))) stored = { state: raw.state, key: raw.key ?? null };
  } catch {}
  if (stored.state) on.state(stored.state);
  const save = () => lsSet(lsBoard(room), JSON.stringify(stored));

  const authed = new Set<DataConnection>();
  let presence: Omit<Presence, "at"> | null = null;
  let peer: Peer | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let taken = false;

  const count = () => on.regies(authed.size);
  const sendTo = (c: DataConnection, m: ToRegie) => {
    try {
      if (c.open) c.send(m);
    } catch {}
  };

  const onConnection = (conn: DataConnection) => {
    conn.on("data", (raw) => {
      const msg = raw as ToBoard;
      if (!msg || typeof msg !== "object" || typeof msg.key !== "string") return;
      if (msg.t === "hello") {
        // Die erste Regie legt den Schlüssel fest, danach gilt nur noch dieser
        if (!stored.key && msg.key) {
          stored.key = msg.key;
          save();
        }
        if (!msg.key || msg.key !== stored.key) {
          sendTo(conn, { t: "denied" });
          setTimeout(() => conn.close(), 500);
          return;
        }
        authed.add(conn);
        count();
        sendTo(conn, { t: "welcome", state: stored.state });
        if (presence) sendTo(conn, { t: "presence", p: presence });
        return;
      }
      if (msg.t === "state") {
        if (!authed.has(conn) || msg.key !== stored.key || !isGameState(msg.state)) return;
        if (raw && JSON.stringify(msg.state).length > 400_000) return;
        if (stored.state && msg.state.v <= stored.state.v) {
          sendTo(conn, { t: "state", state: stored.state, reject: true });
          return;
        }
        stored.state = msg.state;
        save();
        on.state(msg.state);
        authed.forEach((c) => c !== conn && sendTo(c, { t: "state", state: msg.state }));
      }
    });
    const drop = () => {
      authed.delete(conn);
      count();
    };
    conn.on("close", drop);
    conn.on("error", drop);
  };

  const start = async () => {
    if (stopped) return;
    if (!taken) on.status("connecting");
    try {
      peer = await createPeer(boardPeerId(room));
    } catch {
      on.status("offline");
      timer = setTimeout(start, 4000);
      return;
    }
    if (stopped) return peer.destroy();
    const p = peer;
    p.on("open", () => {
      taken = false;
      on.status("live");
    });
    p.on("connection", onConnection);
    p.on("disconnected", () => {
      if (p.destroyed || stopped || taken) return;
      // Direktverbindungen bestehen weiter, nur neue Regien können sich gerade nicht melden
      on.status("offline");
      setTimeout(() => !stopped && !p.destroyed && p.reconnect(), 2000);
    });
    p.on("error", (err) => {
      if (stopped) return;
      const type = (err as { type?: string }).type;
      if (type === "unavailable-id") {
        // Unter dieser ID ist schon ein Board angemeldet (anderes Fenster oder kurz nach Neuladen)
        taken = true;
        on.status("taken");
        p.destroy();
        timer = setTimeout(start, 5000);
      } else if (type === "network" || type === "server-error" || type === "socket-error" || type === "socket-closed") {
        on.status("offline");
        if (p.destroyed) timer = setTimeout(start, 4000);
      }
    });
  };
  void start();

  return {
    setPresence(pr) {
      presence = pr;
      authed.forEach((c) => sendTo(c, { t: "presence", p: pr }));
    },
    stop() {
      stopped = true;
      if (timer) clearTimeout(timer);
      peer?.destroy();
    },
  };
}
