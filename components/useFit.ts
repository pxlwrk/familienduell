"use client";
import { useLayoutEffect, type RefObject } from "react";

/**
 * Verkleinert die Schrift eines Elements, bis der Inhalt hineinpasst.
 * Misst in Bühnenpixeln, daher unabhängig von der Skalierung.
 */
export function useFit(ref: RefObject<HTMLElement | null>, deps: unknown[], max: number, min: number, checkHeight = false) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    let size = max;
    el.style.fontSize = `${size}px`;
    while (size > min && (el.scrollWidth > el.clientWidth + 1 || (checkHeight && el.scrollHeight > el.clientHeight + 1))) {
      size -= 2;
      el.style.fontSize = `${size}px`;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
