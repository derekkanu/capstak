"use client";

import { useSyncExternalStore } from "react";
import { toBenchmarkRecord } from "./benchmark";
import { today } from "./purposes";
import { SAMPLE_ANSWERS, SAMPLE_BASICS, SAMPLE_MODEL, SAMPLE_NUMBERS, sampleDocs } from "./sample";
import type { Desk, OwnerFile, Purpose, ValuationFile } from "./types";

/* The browser store. Until there are real accounts, each email's file lives in this browser's localStorage, and
   "signed in" means a session email is set. The same email on the same browser opens the same file again. Real
   email codes and a database replace this later without changing the screens. */

const KEY = "capstack:v1";

export type Preview = "mine" | "new" | "complete";

/* `stash` holds the owner's real file while a testing preview (an empty file, or a complete one) is shown in its
   place; switching back to "mine" restores it and drops whatever was changed during the preview. */
type State = { session: string | null; files: Record<string, OwnerFile>; preview?: Preview; stash?: OwnerFile };

const empty: State = { session: null, files: {} };
let cache: State | null = null;
const listeners = new Set<() => void>();

function read(): State {
  if (cache) return cache;
  try {
    const raw = window.localStorage.getItem(KEY);
    cache = raw ? migrateState({ ...empty, ...JSON.parse(raw) }) : empty;
  } catch {
    cache = empty;
  }
  return cache!;
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `v${Date.now()}${Math.random().toString(36).slice(2, 8)}`);

export function newValuation(purpose: Purpose, now = new Date()): ValuationFile {
  const iso = now.toISOString();
  return { id: newId(), purpose, asOf: today(now), answers: {}, createdAt: iso, updatedAt: iso };
}

/** Files saved before Dec 2026 had one purpose on the file and no valuations: that purpose becomes the file's
 *  first valuation, and nothing else changes. Safe to run on a file that's already new. */
export function migrateFile(raw: OwnerFile & { purpose?: Purpose | null }): OwnerFile {
  if (Array.isArray(raw.valuations)) return raw;
  const { purpose, ...rest } = raw;
  const valuations: ValuationFile[] = purpose
    ? [{ ...newValuation(purpose, new Date(raw.createdAt || Date.now())), id: "first", asOf: today(new Date(raw.updatedAt || Date.now())) }]
    : [];
  return { ...rest, valuations, active: valuations[0]?.id ?? null };
}

function migrateState(s: State): State {
  const files: Record<string, OwnerFile> = {};
  for (const [k, f] of Object.entries(s.files ?? {})) files[k] = migrateFile(f);
  return { ...s, files, stash: s.stash ? migrateFile(s.stash) : undefined };
}

const desks = new WeakMap<OwnerFile, Desk>();

/** the owner file with its open valuation's purpose alongside, as every screen reads it (the same object for the
 *  same file, so effects that depend on it don't re-run for nothing) */
export function deskOf(f: OwnerFile): Desk {
  const hit = desks.get(f);
  if (hit) return hit;
  const valuation = f.valuations.find((v) => v.id === f.active) ?? f.valuations[0] ?? null;
  const d: Desk = { ...f, valuation, purpose: valuation?.purpose ?? null };
  desks.set(f, d);
  return d;
}

function write(next: State) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // private mode or full storage: keep it in memory for this visit
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const normaliseEmail = (e: string) => e.trim().toLowerCase();

export function hasFile(email: string) {
  return !!read().files[normaliseEmail(email)];
}

/** signs in (or up): opens this email's file, starting a new one if there isn't one */
export function signIn(name: string, email: string, shareFigures = false) {
  const s = read();
  const key = normaliseEmail(email);
  const now = new Date().toISOString();
  const existing = s.files[key];
  const file: OwnerFile = existing ?? {
    name: name.trim(),
    email: key,
    valuations: [],
    active: null,
    basics: null,
    numbers: null,
    model: {},
    docs: [],
    consent: { benchmarks: shareFigures, at: now },
    createdAt: now,
    updatedAt: now,
  };
  write({ session: key, files: { ...s.files, [key]: file } });
}

/** Testing: throw away this email's file so signing up with it starts from the very beginning. */
export function forgetFile(email: string) {
  const s = read();
  const key = normaliseEmail(email);
  const files = { ...s.files };
  delete files[key];
  const mine = s.session === key;
  write({ ...s, files, session: mine ? null : s.session, preview: mine ? undefined : s.preview, stash: mine ? undefined : s.stash });
}

export function signOut() {
  // leaving a preview puts the real file back first
  if (read().preview && read().preview !== "mine") setPreview("mine");
  write({ ...read(), session: null });
}

/** Testing: show the dashboard as a brand-new owner, or with everything provided, then switch back. */
export function setPreview(mode: Preview) {
  const s = read();
  if (!s.session || !s.files[s.session]) return;
  const real = s.stash ?? s.files[s.session];
  if (mode === "mine") {
    write({ ...s, files: { ...s.files, [s.session]: real }, preview: undefined, stash: undefined });
    return;
  }
  const now = new Date().toISOString();
  const shown: OwnerFile =
    mode === "new"
      ? { ...real, basics: null, numbers: null, model: {}, docs: [], chapterUpdatedAt: {}, updatedAt: now }
      : {
          ...real,
          // every valuation gets its own answers filled in too
          valuations: (real.valuations.length ? real.valuations : [newValuation("sell")]).map((v) => ({ ...v, answers: { ...SAMPLE_ANSWERS[v.purpose] } })),
          active: real.active ?? real.valuations[0]?.id ?? null,
          basics: SAMPLE_BASICS,
          numbers: { ...SAMPLE_NUMBERS, months: [...SAMPLE_NUMBERS.months] },
          model: { ...SAMPLE_MODEL },
          docs: sampleDocs(now),
          chapterUpdatedAt: { basics: now, numbers: now, model: now },
          updatedAt: now,
        };
  write({ ...s, files: { ...s.files, [s.session]: shown }, preview: mode, stash: real });
}

/** The owner's choice to let Capstack use their figures, without their name, for benchmarks. */
export function setConsent(on: boolean) {
  updateFile((f) => ({ ...f, consent: { benchmarks: on, at: new Date().toISOString() } }));
  if (on) shareFigures();
}

/** Sends this file's anonymised record, only if the owner agreed, and never from a testing preview. */
export function shareFigures() {
  const s = read();
  if (!s.session || (s.preview && s.preview !== "mine")) return;
  let f = s.files[s.session];
  if (!f?.consent?.benchmarks) return;
  if (!f.benchmarkId) {
    updateFile((x) => ({ ...x, benchmarkId: crypto.randomUUID() }));
    f = read().files[s.session];
  }
  const record = toBenchmarkRecord(deskOf(f), f.benchmarkId!);
  if (!record) return;
  fetch("/api/benchmarks", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(record) }).catch(() => {});
}

export function usePreview(): Preview {
  return useSyncExternalStore(
    subscribe,
    () => read().preview ?? "mine",
    () => "mine",
  );
}

export function updateFile(change: (f: OwnerFile) => OwnerFile) {
  const s = read();
  if (!s.session || !s.files[s.session]) return;
  const next = { ...change(s.files[s.session]), updatedAt: new Date().toISOString() };
  write({ ...s, files: { ...s.files, [s.session]: next } });
}

/** changes the open valuation only (its answers, its as-of date) */
export function updateValuation(change: (v: ValuationFile) => ValuationFile) {
  updateFile((f) => {
    const id = deskOf(f).valuation?.id;
    if (!id) return f;
    return { ...f, valuations: f.valuations.map((v) => (v.id === id ? { ...change(v), updatedAt: new Date().toISOString() } : v)) };
  });
}

/** starts a valuation for this purpose and opens it */
export function startValuation(purpose: Purpose) {
  const v = newValuation(purpose);
  updateFile((f) => ({ ...f, valuations: [...f.valuations, v], active: v.id }));
  return v.id;
}

export function openValuation(id: string) {
  updateFile((f) => (f.valuations.some((v) => v.id === id) ? { ...f, active: id } : f));
}

/** removes a valuation (never the last one); the business facts stay */
export function removeValuation(id: string) {
  updateFile((f) => {
    if (f.valuations.length <= 1) return f;
    const valuations = f.valuations.filter((v) => v.id !== id);
    return { ...f, valuations, active: f.active === id ? valuations[0].id : f.active };
  });
}

/** the signed-in owner's file, seen through its open valuation; `ready` is false until the browser store has been read */
export function useOwnerFile(): { ready: boolean; file: Desk | null } {
  const state = useSyncExternalStore(
    subscribe,
    () => read(),
    () => null,
  );
  if (!state) return { ready: false, file: null };
  const f = state.session ? state.files[state.session] : null;
  return { ready: true, file: f ? deskOf(f) : null };
}
