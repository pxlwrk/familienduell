"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Answer, GameState } from "@/lib/types";
import { currentRound, revealedSum, winner } from "@/lib/game";
import { useFit } from "./useFit";

const up = (s: string) => s.toLocaleUpperCase("de-DE");
const TYPE_MS = 28;

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const m = matchMedia("(prefers-reduced-motion: reduce)");
    setReduce(m.matches);
    const on = () => setReduce(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return reduce;
}

/** Passt die feste 1920x1080-Bühne in den verfügbaren Platz ein (mit Rand bei anderen Seitenverhältnissen). */
function Stage({ children, className }: { children: React.ReactNode; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [t, setT] = useState({ s: 0, x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const fit = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      const s = Math.min(w / 1920, h / 1080);
      setT({ s, x: (w - 1920 * s) / 2, y: (h - 1080 * s) / 2 });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div className="stage-wrap" ref={wrap}>
      <div
        className={`stage ${className ?? ""}`}
        style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.s})`, visibility: t.s ? "visible" : "hidden" }}
      >
        {children}
      </div>
    </div>
  );
}

function AnswerRow({ i, a, open, animate }: { i: number; a: Answer; open: boolean; animate: boolean }) {
  const full = `${i + 1}.${up(a.text)}`;
  const [shown, setShown] = useState(open ? full : `${i + 1}.`);
  const [pts, setPts] = useState(open ? String(a.points) : "--");
  const wasOpen = useRef(open);
  const lab = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (open && !wasOpen.current && animate) {
      let n = String(i + 1).length + 1;
      setShown(full.slice(0, n));
      const iv = setInterval(() => {
        n++;
        setShown(full.slice(0, n));
        if (n >= full.length) {
          clearInterval(iv);
          setPts(String(a.points));
        }
      }, TYPE_MS);
      wasOpen.current = true;
      return () => clearInterval(iv);
    }
    wasOpen.current = open;
    setShown(open ? full : `${i + 1}.`);
    setPts(open ? String(a.points) : "--");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, full, a.points]);

  return (
    <div className="r">
      <span className="lab" ref={lab}>
        {shown}
      </span>
      <span className="lead" />
      <span className="pts">{pts}</span>
    </div>
  );
}

function FitText({ text, className, max, min }: { text: string; className: string; max: number; min: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useFit(ref, [text], max, min);
  return (
    <div className={className} ref={ref}>
      {text}
    </div>
  );
}

function TeamBox({ name, score, lead }: { name: string; score: number; lead: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useFit(ref, [name], 50, 24);
  return (
    <div className={`tbox${lead ? " lead-team" : ""}`}>
      <span className="nm" ref={ref}>
        {up(name)}
      </span>
      <span className="sc">{score}</span>
    </div>
  );
}

function Question({ text, show }: { text: string; show: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useFit(ref, [text, show], 48, 30, true);
  return (
    <div className={show ? "q-open" : "veiled"}>
      <div className="ask">WIR HABEN 100 LEUTE GEFRAGT:</div>
      {/* Sichtbarkeit direkt am Element, damit kein Browser einen alten Zustand vererbt */}
      <div className="qtext" ref={ref} style={{ visibility: show ? "visible" : "hidden" }} aria-hidden={!show}>
        {up(text)}
      </div>
    </div>
  );
}

/**
 * Das Board. Rendert ausschließlich aus dem Spielstand.
 * `animate` steuert Schreibmaschine und X-Einblendung (in der Vorschau der Regie aus).
 */
export default function Board({ state, animate = true, message }: { state: GameState | null; animate?: boolean; message?: string }) {
  const reduce = usePrefersReducedMotion();
  const anim = animate && !reduce;
  const [xs, setXs] = useState(0);
  const [bump, setBump] = useState(false);
  const lastSeq = useRef<number | null>(null);
  const lastPot = useRef<number | null>(null);

  // X-Einblendung: nur für Ereignisse, die nach dem ersten Laden neu sind
  useEffect(() => {
    if (!state) return;
    if (lastSeq.current === null) {
      lastSeq.current = state.seq;
      return;
    }
    const fresh = state.events.filter((e) => e.seq > (lastSeq.current ?? 0));
    lastSeq.current = Math.max(lastSeq.current, state.seq);
    const x = [...fresh].reverse().find((e) => e.type === "x");
    if (x && x.type === "x" && animate) {
      setXs(x.n);
      const t = setTimeout(() => setXs(0), 1500);
      return () => clearTimeout(t);
    }
  }, [state, animate]);

  const potValue = state ? (state.banked ? state.bankedPts : state.pot) : 0;
  useEffect(() => {
    if (lastPot.current !== null && lastPot.current !== potValue && anim) {
      setBump(true);
      const t = setTimeout(() => setBump(false), 400);
      lastPot.current = potValue;
      return () => clearTimeout(t);
    }
    lastPot.current = potValue;
  }, [potValue, anim]);

  if (!state) {
    return (
      <Stage className="attract">
        <div className="tv">
          <div className="ybar">
            <span className="lamps"><i /><i /><i /></span>
            <span className="ttl">FAMILIENDUELL</span>
            <span className="lamps"><i /><i /><i /></span>
          </div>
          <div className="bezel">
            <div className="screen">
              <div className="view">
                <div className="center">
                  <FitText className="mid" text={message ?? "VERBINDE"} max={76} min={36} />
                  <div className="smallt cursor">_</div>
                </div>
              </div>
            </div>
            <div className="potbar">&nbsp;</div>
          </div>
          <div className="bottom">
            <div className="tbox" />
            <div className="xbar"><i>X</i><i>X</i><i>X</i></div>
            <div className="tbox" />
          </div>
        </div>
      </Stage>
    );
  }

  const R = currentRound(state);
  const sum = revealedSum(state);
  const w = winner(state);
  const header =
    state.screen === "game"
      ? `RUNDE ${state.round + 1}${state.mult === 2 ? "  DOPPELTE PUNKTE" : state.mult === 3 ? "  DREIFACHE PUNKTE" : ""}`
      : up(state.catalog.title);
  const leader = state.screen === "win" ? w : null;

  return (
    <Stage className={state.screen !== "game" ? "attract" : ""}>
      <div className="tv">
        <div className="ybar">
          <span className="lamps"><i /><i /><i /></span>
          <span className="ttl">{header}</span>
          <span className="lamps"><i /><i /><i /></span>
        </div>
        <div className="bezel">
          <div className="screen">
            {state.screen === "title" && (
              <div className="view">
                <div className="center">
                  <FitText className="huge" text={up(state.catalog.title)} max={162} min={70} />
                  <FitText className="mid" text={up(state.catalog.subtitle)} max={76} min={36} />
                  <FitText className="smallt" text={`${up(state.teams[0].name)} GEGEN ${up(state.teams[1].name)}`} max={50} min={26} />
                  <div className="smallt cursor">_</div>
                </div>
              </div>
            )}
            {state.screen === "game" && (
              <div className="view">
                <Question text={R.q} show={state.showQ} />
                <div className={`rows${R.a.length > 6 ? " many" : ""}`} key={`${state.catalog.id}-${state.round}`}>
                  {R.a.map((a, i) => (
                    <AnswerRow key={i} i={i} a={a} open={!!state.rev[i]} animate={anim} />
                  ))}
                </div>
                <div className="sum">SUMME {String(sum).padStart(3, " ")}</div>
              </div>
            )}
            {state.screen === "win" && (
              <div className="view">
                <div className="center">
                  <div className="mid">SIEGER</div>
                  <FitText className="huge" text={w === null ? "UNENTSCHIEDEN" : up(state.teams[w].name)} max={162} min={60} />
                  <div className="mid">
                    {state.teams[0].score} : {state.teams[1].score}
                  </div>
                </div>
              </div>
            )}
          </div>
          <div className={`potbar${bump ? " bump" : ""}`}>{potValue}</div>
        </div>
        <div className="bottom">
          <TeamBox name={state.teams[0].name} score={state.teams[0].score} lead={leader === 0} />
          <div className="xbar">
            {[0, 1, 2].map((i) => (
              <i key={i} className={i < state.strikes ? "on" : ""}>
                X
              </i>
            ))}
          </div>
          <TeamBox name={state.teams[1].name} score={state.teams[1].score} lead={leader === 1} />
        </div>
      </div>
      {xs > 0 && (
        <div className="xfx">
          {Array.from({ length: xs }, (_, i) => (
            <span key={i}>X</span>
          ))}
        </div>
      )}
    </Stage>
  );
}
