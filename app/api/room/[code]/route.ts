import { NextResponse } from "next/server";
import { getState, normalizeCode, putState } from "@/lib/store";
import { isGameState } from "@/lib/game";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ code: string }> };

export async function GET(_req: Request, { params }: Ctx) {
  const code = normalizeCode((await params).code);
  if (!code) return NextResponse.json({ error: "Ungültiger Code" }, { status: 400 });
  const state = await getState(code);
  if (!state) return NextResponse.json({ error: "Raum nicht gefunden" }, { status: 404 });
  return NextResponse.json({ state }, { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: Request, { params }: Ctx) {
  const code = normalizeCode((await params).code);
  if (!code) return NextResponse.json({ error: "Ungültiger Code" }, { status: 400 });
  const adminKey = req.headers.get("x-admin-key") ?? "";
  const text = await req.text();
  if (text.length > 300_000) return NextResponse.json({ error: "Zu groß" }, { status: 413 });
  let state: unknown;
  try {
    state = (JSON.parse(text) as { state?: unknown }).state;
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }
  if (!isGameState(state)) return NextResponse.json({ error: "Ungültiger Spielstand" }, { status: 400 });
  const res = await putState(code, adminKey, state);
  if (res.ok) return NextResponse.json({ v: res.v });
  const status = res.reason === "missing" ? 404 : res.reason === "forbidden" ? 403 : 409;
  return NextResponse.json({ error: res.reason, state: res.state }, { status });
}
