"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useToast } from "@/components/ui";
import { announceSoundChange, deleteUpload, saveUpload, SOUND_FILES, SOUND_LABELS, SOUND_NAMES, SoundPlayer, soundSources, type SoundName } from "@/lib/sounds";
import type { SoundSource } from "@/lib/types";

const SRC_TEXT: Record<SoundSource, string> = {
  upload: "Hochgeladen in diesem Browser",
  server: "Vom Server (public/sounds)",
  synth: "Ersatzton aus dem Browser",
  missing: "Kein Sound (Intro bleibt stumm)",
};

export default function SoundsClient() {
  const [src, setSrc] = useState<Record<SoundName, SoundSource> | null>(null);
  const player = useRef<SoundPlayer | null>(null);
  const multi = useRef<HTMLInputElement>(null);
  const { show, toast } = useToast();

  const refresh = useCallback(async () => setSrc(await soundSources()), []);
  useEffect(() => {
    void refresh();
  }, [refresh]);

  const test = async (n: SoundName) => {
    player.current ??= new SoundPlayer();
    await player.current.unlock();
    if (n === "intro") {
      player.current.intro(true);
      setTimeout(() => player.current?.intro(false), 6000);
    } else player.current.play(n);
  };

  const upload = async (n: SoundName, f: File) => {
    if (!f.type.startsWith("audio/") && !/\.(mp3|wav|ogg|m4a)$/i.test(f.name)) return show("Bitte eine Audiodatei wählen (MP3, WAV, OGG oder M4A).");
    await saveUpload(n, f);
    player.current = null;
    await refresh();
    announceSoundChange();
    show(`${SOUND_LABELS[n]} gespeichert.`);
  };

  /** Mehrere Dateien auf einmal: Zuordnung über den Dateinamen (z. B. ding.mp3) */
  const uploadMany = async (files: FileList) => {
    let n = 0;
    for (const f of Array.from(files)) {
      const base = f.name.toLowerCase().replace(/\.[a-z0-9]+$/, "");
      const name = SOUND_NAMES.find((k) => SOUND_FILES[k] === base || k === base);
      if (name) {
        await saveUpload(name, f);
        n++;
      }
    }
    player.current = null;
    await refresh();
    announceSoundChange();
    show(n ? `${n} Sound${n > 1 ? "s" : ""} zugeordnet und gespeichert.` : "Keine Datei passte zu den erwarteten Namen (z. B. ding.mp3).");
  };

  return (
    <div className="admin">
      <div className="abar">
        <h1>
          Sounds verwalten
          <small>Gilt für diesen Browser. Bitte auf dem Gerät am Beamer öffnen.</small>
        </h1>
        <button onClick={() => multi.current?.click()}>Mehrere Dateien hochladen</button>
        <Link href="/" className="btn link">
          Zur Startseite
        </Link>
        <input
          ref={multi}
          type="file"
          accept="audio/*,.mp3"
          multiple
          hidden
          onChange={(e) => {
            if (e.target.files?.length) void uploadMany(e.target.files);
            e.target.value = "";
          }}
        />
      </div>
      <div style={{ maxWidth: 820, margin: "0 auto", padding: 20 }} className="stack">
        <div className="panel small" style={{ lineHeight: 1.6 }}>
          Das Board sucht für jeden Sound zuerst eine hier hochgeladene Datei, danach eine Datei im Ordner{" "}
          <code>public/sounds</code> auf dem Server. Fehlt beides, erklingt ein im Browser erzeugter Ersatzton. Beim Hochladen
          mehrerer Dateien erfolgt die Zuordnung über den Dateinamen: <code>intro.mp3</code>, <code>ding.mp3</code>,{" "}
          <code>komplett.mp3</code>, <code>buzzer.mp3</code>, <code>punkte.mp3</code>, <code>sieger.mp3</code>.
        </div>
        <div className="panel">
          {SOUND_NAMES.map((n) => (
            <div key={n} className="row" style={{ padding: "10px 0", borderTop: "1px solid #e4e7f7" }}>
              <div style={{ flex: 1, minWidth: 180 }}>
                <strong>{SOUND_LABELS[n]}</strong>
                <div className="small muted">
                  {SOUND_FILES[n]}.mp3 · {src ? SRC_TEXT[src[n]] : "wird geprüft …"}
                </div>
              </div>
              <button onClick={() => test(n)}>▶ Anhören</button>
              <label className="btn">
                Datei wählen
                <input
                  type="file"
                  accept="audio/*,.mp3"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void upload(n, f);
                    e.target.value = "";
                  }}
                />
              </label>
              {src?.[n] === "upload" && (
                <button
                  className="danger"
                  onClick={async () => {
                    await deleteUpload(n);
                    player.current = null;
                    await refresh();
                    announceSoundChange();
                  }}
                >
                  Entfernen
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      {toast}
    </div>
  );
}
