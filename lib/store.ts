import "server-only";
import { Redis } from "@upstash/redis";
import type { GameState, Presence } from "./types";

/** Räume leben 48 Stunden nach der letzten Änderung. */
const TTL = 60 * 60 * 48;
const PRESENCE_TTL = 20;
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export type PutResult = { ok: true; v: number } | { ok: false; reason: "missing" | "forbidden" | "conflict"; state?: GameState };

interface Backend {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, opts: { ex: number; nx?: boolean }): Promise<boolean>;
  expire(key: string, sec: number): Promise<void>;
}

function redisBackend(): Backend | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  const r = new Redis({ url, token, automaticDeserialization: true });
  return {
    get: <T>(k: string) => r.get<T>(k),
    async set(k, v, { ex, nx }) {
      const res = nx ? await r.set(k, v, { ex, nx: true }) : await r.set(k, v, { ex });
      return res === "OK";
    },
    async expire(k, sec) {
      await r.expire(k, sec);
    },
  };
}

/** Speicher im Arbeitsspeicher, wenn kein Redis konfiguriert ist (lokale Entwicklung). */
function memoryBackend(): Backend {
  const g = globalThis as unknown as { __fdMem?: Map<string, { v: string; exp: number }> };
  const m = (g.__fdMem ??= new Map());
  const alive = (k: string) => {
    const e = m.get(k);
    if (e && e.exp < Date.now()) m.delete(k);
    return m.get(k);
  };
  return {
    async get<T>(k: string) {
      const e = alive(k);
      return e ? (JSON.parse(e.v) as T) : null;
    },
    async set(k, v, { ex, nx }) {
      if (nx && alive(k)) return false;
      m.set(k, { v: JSON.stringify(v), exp: Date.now() + ex * 1000 });
      return true;
    },
    async expire(k, sec) {
      const e = alive(k);
      if (e) e.exp = Date.now() + sec * 1000;
    },
  };
}

let backend: Backend | null = null;
function db(): Backend {
  return (backend ??= redisBackend() ?? memoryBackend());
}

export const storeKind = () => (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL ? "redis" : "memory");

const k = (code: string, part: "state" | "v" | "key" | "presence") => `fd:${code}:${part}`;

export function normalizeCode(code: string): string | null {
  const c = code.toUpperCase().trim();
  return /^[A-Z0-9]{4,8}$/.test(c) ? c : null;
}

function randomCode(len = 4): string {
  const bytes = crypto.getRandomValues(new Uint8Array(len));
  return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

export async function createRoom(state: GameState): Promise<{ code: string; adminKey: string }> {
  const adminKey = crypto.randomUUID();
  for (let attempt = 0; attempt < 20; attempt++) {
    const code = randomCode(attempt < 10 ? 4 : 5);
    if (await db().set(k(code, "key"), adminKey, { ex: TTL, nx: true })) {
      await db().set(k(code, "state"), state, { ex: TTL });
      await db().set(k(code, "v"), state.v, { ex: TTL });
      return { code, adminKey };
    }
  }
  throw new Error("Kein freier Raumcode gefunden");
}

export const getState = (code: string) => db().get<GameState>(k(code, "state"));
export const getVersion = (code: string) => db().get<number>(k(code, "v"));

export async function putState(code: string, adminKey: string, state: GameState): Promise<PutResult> {
  const key = await db().get<string>(k(code, "key"));
  if (!key) return { ok: false, reason: "missing" };
  if (key !== adminKey) return { ok: false, reason: "forbidden" };
  const v = await db().get<number>(k(code, "v"));
  if (v != null && state.v <= v) {
    return { ok: false, reason: "conflict", state: (await getState(code)) ?? undefined };
  }
  await db().set(k(code, "state"), state, { ex: TTL });
  await db().set(k(code, "v"), state.v, { ex: TTL });
  await db().expire(k(code, "key"), TTL);
  return { ok: true, v: state.v };
}

export async function setPresence(code: string, p: Presence): Promise<boolean> {
  if (!(await db().get<number>(k(code, "v")))) return false;
  await db().set(k(code, "presence"), p, { ex: PRESENCE_TTL });
  return true;
}

export const getPresence = (code: string) => db().get<Presence>(k(code, "presence"));
