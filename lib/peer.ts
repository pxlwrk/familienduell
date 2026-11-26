"use client";
import type { Peer, PeerOptions } from "peerjs";

/**
 * PeerJS-Konfiguration.
 *
 * Ohne Umgebungsvariablen wird der kostenlose öffentliche PeerJS-Vermittlungsserver genutzt.
 * Er hilft nur beim Verbindungsaufbau, die Spieldaten fließen direkt zwischen den Geräten.
 * Optional lassen sich ein eigener PeerJS-Server und ein TURN-Server eintragen.
 */
export const PEER_PREFIX = "familienduell-v2-";
export const boardPeerId = (room: string) => `${PEER_PREFIX}${room.toUpperCase()}`;

function iceServers(): RTCIceServer[] {
  const list: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
    { urls: "stun:global.stun.twilio.com:3478" },
  ];
  const turn = process.env.NEXT_PUBLIC_TURN_URL;
  if (turn) {
    list.push({
      urls: turn.split(",").map((u) => u.trim()),
      username: process.env.NEXT_PUBLIC_TURN_USER,
      credential: process.env.NEXT_PUBLIC_TURN_PASS,
    });
  }
  return list;
}

export function peerOptions(): PeerOptions {
  const opts: PeerOptions = { debug: 0, config: { iceServers: iceServers() } };
  const host = process.env.NEXT_PUBLIC_PEER_HOST;
  if (host) {
    opts.host = host;
    opts.port = Number(process.env.NEXT_PUBLIC_PEER_PORT || 443);
    opts.path = process.env.NEXT_PUBLIC_PEER_PATH || "/";
    opts.secure = (process.env.NEXT_PUBLIC_PEER_SECURE ?? (opts.port === 443 ? "true" : "false")) === "true";
  }
  return opts;
}

/** PeerJS greift beim Import auf `window` zu, deshalb erst im Browser laden. */
export async function createPeer(id?: string): Promise<Peer> {
  const { Peer } = await import("peerjs");
  return id ? new Peer(id, peerOptions()) : new Peer(peerOptions());
}
