import { NextResponse } from "next/server";
import { getPresence, normalizeCode, setPresence } from "@/lib/store";
import type { Presence } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const code = normalizeCode((await params).code);
  if (!code) return NextResponse.json({ error: "Ungültiger Code" }, { status: 400 });
  const presence = await getPresence(code);
  return NextResponse.json({ presence, now: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request, { params }: Ctx) {
  const code = normalizeCode((await params).code);
  if (!code) return NextResponse.json({ error: "Ungültiger Code" }, { status: 400 });
  let body: Partial<Presence> = {};
  try {
    body = (await req.json()) as Partial<Presence>;
  } catch {}
  const sounds: Presence["sounds"] = {};
  if (body.sounds && typeof body.sounds === "object") {
    for (const [name, src] of Object.entries(body.sounds).slice(0, 10)) {
      if (["upload", "server", "synth", "missing"].includes(String(src))) sounds[name.slice(0, 20)] = src;
    }
  }
  const p: Presence = { at: Date.now(), audio: !!body.audio, fullscreen: !!body.fullscreen, sounds };
  const ok = await setPresence(code, p);
  return NextResponse.json({ ok }, { status: ok ? 200 : 404 });
}
