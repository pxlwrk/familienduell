"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type Ask = { title: string; text: string; ok: string; danger?: boolean; resolve: (v: boolean) => void };

/** Bestätigungsdialog als Promise: `if (await ask(...)) ...` */
export function useConfirm() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const confirm = useCallback(
    (title: string, text: string, ok = "OK", danger = false) =>
      new Promise<boolean>((resolve) => setAsk({ title, text, ok, danger, resolve })),
    [],
  );
  const close = (v: boolean) => {
    ask?.resolve(v);
    setAsk(null);
  };
  const okRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ask) return;
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        ask.resolve(false);
        setAsk(null);
      }
    };
    addEventListener("keydown", onKey, true);
    return () => removeEventListener("keydown", onKey, true);
  }, [ask]);
  const dialog = ask ? (
    <div className="dlg-back" onClick={() => close(false)}>
      <div className="dlg" role="dialog" aria-modal="true" aria-labelledby="dlg-t" onClick={(e) => e.stopPropagation()}>
        <h3 id="dlg-t">{ask.title}</h3>
        <p>{ask.text}</p>
        <div className="row">
          <button onClick={() => close(false)}>Abbrechen</button>
          <button ref={okRef} className={`solid${ask.danger ? " danger" : ""}`} onClick={() => close(true)}>
            {ask.ok}
          </button>
        </div>
      </div>
    </div>
  ) : null;
  return { confirm, dialog, open: !!ask };
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const t = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(t.current);
    t.current = setTimeout(() => setMsg(null), 3500);
  }, []);
  const toast = msg ? (
    <div className="toast" role="status">
      {msg}
    </div>
  ) : null;
  return { show, toast };
}
