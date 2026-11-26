"use client";
import { DEFAULT_CATALOG, parseCatalog } from "./catalogs";
import type { Catalog } from "./types";

const KEY = "fd:catalogs";

/** Eigene Kataloge liegen im Browser (localStorage). Der Beispielkatalog ist immer dabei. */
export function loadLibrary(): Catalog[] {
  let own: Catalog[] = [];
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (Array.isArray(raw)) {
      own = raw.flatMap((c) => {
        try {
          return [parseCatalog(c)];
        } catch {
          return [];
        }
      });
    }
  } catch {}
  return [DEFAULT_CATALOG, ...own.filter((c) => c.id !== DEFAULT_CATALOG.id)];
}

export const isBuiltin = (c: Catalog) => c.id === DEFAULT_CATALOG.id;

function saveOwn(list: Catalog[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.filter((c) => !isBuiltin(c))));
  } catch {}
}

export function saveCatalog(c: Catalog) {
  const list = loadLibrary().filter((x) => !isBuiltin(x));
  const i = list.findIndex((x) => x.id === c.id);
  if (i >= 0) list[i] = c;
  else list.push(c);
  saveOwn(list);
}

export function deleteCatalog(id: string) {
  saveOwn(loadLibrary().filter((x) => x.id !== id));
}

export function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function slug(s: string) {
  return (
    s
      .toLowerCase()
      .replace(/ä/g, "ae")
      .replace(/ö/g, "oe")
      .replace(/ü/g, "ue")
      .replace(/ß/g, "ss")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "katalog"
  );
}
