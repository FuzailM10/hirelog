"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { AppState, SenderType, SuggestionPatch } from "./types";

// The browser keeps no business logic: it shows server state and sends actions.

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

async function call<T>(url: string, method: string, body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({ error: "The server sent an unreadable reply." }));
  if (!res.ok) throw new Error(data.error ?? "Request failed.");
  return data as T;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    call<AppState>("/api/state", "GET").then(setState).catch((e) => setError(e.message));
  }, []);

  const run = useCallback(async <T,>(fn: () => Promise<T>): Promise<T | null> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  const value = useMemo<Store>(
    () => ({
      state,
      error,
      busy,
      clearError: () => setError(null),
      addMessage: async (input) => {
        const r = await run(() => call<{ messageId: string; state: AppState }>("/api/messages", "POST", input));
        if (!r) return null;
        setState(r.state);
        return r.messageId;
      },
      edit: async (id, patch) => {
        const s = await run(() => call<AppState>(`/api/suggestions/${id}`, "PATCH", patch));
        if (s) setState(s);
      },
      approve: async (id, acknowledged) => {
        const s = await run(() => call<AppState>(`/api/suggestions/${id}`, "POST", { op: "approve", acknowledged }));
        if (s) setState(s);
      },
      reject: async (id, reason) => {
        const s = await run(() => call<AppState>(`/api/suggestions/${id}`, "POST", { op: "reject", reason }));
        if (s) setState(s);
      },
      refresh: async (id) => {
        const s = await run(() => call<AppState>(`/api/suggestions/${id}`, "POST", { op: "refresh" }));
        if (s) setState(s);
      },
      reset: async () => {
        const s = await run(() => call<AppState>("/api/reset", "POST"));
        if (s) setState(s);
      },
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
