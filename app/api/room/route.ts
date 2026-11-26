import { NextResponse } from "next/server";
import { createRoom } from "@/lib/store";
import { isGameState } from "@/lib/game";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const text = await req.text();
  if (text.length > 300_000) return NextResponse.json({ error: "Zu groß" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return NextResponse.json({ error: "Ungültiges JSON" }, { status: 400 });
  }
  const state = (body as { state?: unknown })?.state;
  if (!isGameState(state)) return NextResponse.json({ error: "Ungültiger Spielstand" }, { status: 400 });
  try {
    const room = await createRoom(state);
    return NextResponse.json(room);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
