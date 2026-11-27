"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { AppState, SenderType, SuggestionPatch } from "./types";

// The browser keeps no business logic: the server runs the pipeline and rules on every action.

interface Store {
  state: AppState | null;
  error: string | null;
  busy: boolean;
  clearError: () => void;
  addMessage: (input: { text: string; senderType: SenderType; from?: string; fromEmail?: string }) => Promise<string | null>;
  edit: (id: string, patch: SuggestionPatch) => Promise<void>;
  approve: (id: string, acknowledged: boolean) => Promise<void>;
  reject: (id: string, reason: string) => Promise<void>;
  refresh: (id: string) => Promise<void>;
  reset: () => Promise<void>;
}

const Ctx = createContext<Store | null>(null);

// Each visitor's demo is private: it's saved in their own browser and sent with every action.
const STORAGE_KEY = "hirelog-demo-v1";

function load(): AppState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AppState) : null;
  } catch {
    return null;
  }
}

function save(state: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Private browsing or storage blocked: the demo still works until the tab closes.
  }
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/demo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({ error: "The server sent an unreadable reply." }));
  if (!res.ok) throw new Error(data.error ?? "Request failed.");
  return data as T;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setStateRaw] = useState<AppState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const setState = useCallback((s: AppState) => {
    setStateRaw(s);
    save(s);
  }, []);

  useEffect(() => {
    const saved = load();
    if (saved) setStateRaw(saved);
    else call<{ state: AppState }>({ op: "init" }).then((r) => setState(r.state)).catch((e) => setError(e.message));
  }, [setState]);

  const run = useCallback(async (body: Record<string, unknown>): Promise<{ state: AppState; messageId?: string } | null> => {
    setBusy(true);
    setError(null);
    try {
      const r = await call<{ state: AppState; messageId?: string }>(body);
      setState(r.state);
      return r;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }, [setState]);

  const value = useMemo<Store>(
    () => ({
      state,
      error,
      busy,
      clearError: () => setError(null),
      addMessage: async (input) => (await run({ op: "addMessage", state, ...input }))?.messageId ?? null,
      edit: async (id, patch) => { await run({ op: "edit", state, id, patch }); },
      approve: async (id, acknowledged) => { await run({ op: "approve", state, id, acknowledged }); },
      reject: async (id, reason) => { await run({ op: "reject", state, id, reason }); },
      refresh: async (id) => { await run({ op: "refresh", state, id }); },
      reset: async () => { await run({ op: "reset" }); },
    }),
    [state, error, busy, run],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore must be used inside StoreProvider");
  return s;
}

export const fmtTime = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const fmtDateTime = (iso: string) =>
  new Date(iso).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
export const fmtDay = (d: string) => new Date(d + "T00:00:00Z").toLocaleDateString([], { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
