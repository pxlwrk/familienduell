import { getState, getVersion, normalizeCode } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const POLL_MS = 350;
const LIFETIME_MS = 50_000;

/**
 * Server-Sent Events: schickt den Spielstand, sobald sich die Version ändert.
 * Die Verbindung endet nach rund 50 Sekunden, EventSource verbindet sich automatisch neu.
 */
export async function GET(req: Request, { params }: { params: Promise<{ code: string }> }) {
  const code = normalizeCode((await params).code);
  if (!code) return new Response("Ungültiger Code", { status: 400 });

  const enc = new TextEncoder();
  const started = Date.now();
  let closed = false;
  req.signal.addEventListener("abort", () => (closed = true));

  const stream = new ReadableStream({
    async start(ctrl) {
      const send = (s: string) => {
        if (!closed) ctrl.enqueue(enc.encode(s));
      };
      send("retry: 500\n\n");
      let last: number | null = null;
      let lastPing = Date.now();
      try {
        while (!closed && Date.now() - started < LIFETIME_MS) {
          const v = await getVersion(code);
          if (v == null) {
            send("event: gone\ndata: {}\n\n");
            break;
          }
          if (v !== last) {
            const state = await getState(code);
            if (state) {
              send(`data: ${JSON.stringify(state)}\n\n`);
              last = v;
            }
          } else if (Date.now() - lastPing > 10_000) {
            send(": ping\n\n");
            lastPing = Date.now();
          }
          await new Promise((r) => setTimeout(r, POLL_MS));
        }
      } catch {
        // Verbindung oder Speicher gestört: Client verbindet neu
      }
      closed = true;
      try {
        ctrl.close();
      } catch {}
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
