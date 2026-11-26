"use client";
import type { SoundKey, SoundSource } from "./types";

/** Interne Namen und Dateinamen der Sounds */
export const SOUND_FILES = {
  intro: "intro",
  ding: "ding",
  done: "komplett",
  buzz: "buzzer",
  fan: "punkte",
  win: "sieger",
} as const;
export type SoundName = keyof typeof SOUND_FILES;
export const SOUND_NAMES = Object.keys(SOUND_FILES) as SoundName[];
/** Kanal, über den /sounds dem Board im selben Browser neue Uploads meldet */
export const SOUND_CHANNEL = "familienduell-sounds";
export function announceSoundChange() {
  try {
    const ch = new BroadcastChannel(SOUND_CHANNEL);
    ch.postMessage("changed");
    ch.close();
  } catch {}
}

export const SOUND_LABELS: Record<SoundName, string> = {
  intro: "Intro",
  ding: "Antwort aufgedeckt",
  done: "Runde komplett",
  buzz: "Buzzer (falsch)",
  fan: "Punkte vergeben",
  win: "Sieger",
};

/* ---------- IndexedDB: hochgeladene Sounds bleiben im Browser des Beamer-Geräts ---------- */

const DB_NAME = "familienduell";
const STORE = "sounds";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const getUpload = (name: SoundName) => tx<Blob | undefined>("readonly", (s) => s.get(name)).catch(() => undefined);
export const saveUpload = (name: SoundName, file: Blob) => tx("readwrite", (s) => s.put(file, name));
export const deleteUpload = (name: SoundName) => tx("readwrite", (s) => s.delete(name));

async function fetchServer(name: SoundName): Promise<ArrayBuffer | null> {
  try {
    const r = await fetch(`/sounds/${SOUND_FILES[name]}.mp3`, { cache: "force-cache" });
    if (!r.ok || !(r.headers.get("content-type") || "").includes("audio")) return null;
    return await r.arrayBuffer();
  } catch {
    return null;
  }
}

/** Sucht für jeden Sound die beste Quelle: Upload, dann Server-Datei, sonst Ersatzton. */
export async function soundSources(): Promise<Record<SoundName, SoundSource>> {
  const out = {} as Record<SoundName, SoundSource>;
  await Promise.all(
    SOUND_NAMES.map(async (n) => {
      if (await getUpload(n)) out[n] = "upload";
      else {
        try {
          const r = await fetch(`/sounds/${SOUND_FILES[n]}.mp3`, { method: "HEAD", cache: "no-store" });
          out[n] = r.ok && (r.headers.get("content-type") || "").includes("audio") ? "server" : n === "intro" ? "missing" : "synth";
        } catch {
          out[n] = n === "intro" ? "missing" : "synth";
        }
      }
    }),
  );
  return out;
}

/* ---------- Abspielen über Web Audio ---------- */

export class SoundPlayer {
  private ctx: AudioContext | null = null;
  private buffers: Partial<Record<SoundName, AudioBuffer>> = {};
  private introSrc: AudioBufferSourceNode | null = null;
  sources: Partial<Record<SoundName, SoundSource>> = {};
  unlocked = false;
  last: { k: string; src: SoundSource; at: number } | null = null;
  private channel: BroadcastChannel | null = null;

  constructor() {
    // Lädt die Sounds neu, sobald auf /sounds in diesem Browser etwas hochgeladen wurde
    try {
      this.channel = new BroadcastChannel(SOUND_CHANNEL);
      this.channel.onmessage = () => {
        if (this.unlocked) void this.load();
      };
    } catch {}
  }

  get audioState(): string {
    return this.ctx ? this.ctx.state : "none";
  }

  private ac(): AudioContext {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    }
    // Browser pausieren den Ton z. B. nach Tabwechsel oder beim Umschalten auf HDMI ("interrupted" in Safari)
    if (this.ctx.state !== "running" && this.ctx.state !== "closed") void this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  /** Muss aus einem Klick heraus aufgerufen werden (Autoplay-Regeln der Browser). */
  async unlock() {
    this.ac();
    this.unlocked = true;
    await this.load();
  }

  async load() {
    const ctx = this.ac();
    await Promise.all(
      SOUND_NAMES.map(async (n) => {
        let data: ArrayBuffer | null = null;
        let src: SoundSource = n === "intro" ? "missing" : "synth";
        const up = await getUpload(n);
        if (up) {
          data = await up.arrayBuffer();
          src = "upload";
        } else {
          data = await fetchServer(n);
          if (data) src = "server";
        }
        if (data) {
          try {
            this.buffers[n] = await ctx.decodeAudioData(data);
          } catch {
            src = n === "intro" ? "missing" : "synth";
            delete this.buffers[n];
          }
        } else delete this.buffers[n];
        this.sources[n] = src;
      }),
    );
  }

  private tone(f: number, type: OscillatorType, t0: number, dur: number, vol: number) {
    const c = this.ac();
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.value = f;
    o.connect(g);
    g.connect(c.destination);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  /** Ersatztöne, falls keine MP3 vorhanden ist (aus dem Original übernommen). */
  private synth(k: SoundName, retried = false) {
    const c = this.ac();
    if (c.state !== "running" && !retried) {
      void c.resume().then(() => this.synth(k, true), () => {});
      return;
    }
    const t = c.currentTime;
    if (k === "buzz") return [98, 103.5, 147].forEach((f) => this.tone(f, "sawtooth", t, 1, 0.12));
    if (k === "ding" || k === "done") {
      this.tone(1318.5, "sine", t, 1.2, 0.3);
      this.tone(1760, "sine", t + 0.13, 1.2, 0.25);
      return;
    }
    if (k === "intro") return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, "square", t + i * 0.12, 0.35, 0.08));
  }

  play(k: SoundKey | "dingdone" | SoundName) {
    if (!this.unlocked) return;
    if (k === "dingdone") {
      this.play("ding");
      setTimeout(() => this.play("done"), 1300);
      return;
    }
    const name = k as SoundName;
    const buf = this.buffers[name];
    const c = this.ac();
    this.last = { k: name, src: buf ? (this.sources[name] ?? "server") : "synth", at: Date.now() };
    if (!buf) return this.synth(name);
    const s = c.createBufferSource();
    s.buffer = buf;
    s.connect(c.destination);
    if (c.state === "running") s.start();
    else c.resume().then(() => s.start(), () => s.start());
    return s;
  }

  intro(on: boolean) {
    try {
      this.introSrc?.stop();
    } catch {}
    this.introSrc = null;
    if (on) this.introSrc = (this.play("intro") as AudioBufferSourceNode | undefined) ?? null;
  }
}
