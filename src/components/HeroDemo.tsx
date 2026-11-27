"use client";

import { useEffect, useState } from "react";
import { HERO_SAMPLES } from "@/lib/hero-samples";
import type { Candidate, Suggestion } from "@/lib/types";
import { Highlighted } from "./Highlighted";

const ACTION: Record<string, string> = { move_stage: "Move to stage", reject_candidate: "Reject candidate", add_note: "Add note", no_update: "No update" };
const SEV = {
  block: { box: "bg-bad-soft", tag: "text-bad", label: "Must fix" },
  confirm: { box: "bg-warn-soft", tag: "text-warn", label: "Check" },
  info: { box: "bg-sunken", tag: "text-muted", label: "Note" },
} as const;

export function HeroDemo() {
  const [active, setActive] = useState(HERO_SAMPLES[0].id);
  const [data, setData] = useState<{ suggestions: Suggestion[]; candidates: Candidate[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch("/api/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sampleId: active }) })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("The demo couldn’t load. Refresh to try again."))))
      .then((d) => !cancelled && setData(d))
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [active]);

  const sample = HERO_SAMPLES.find((s) => s.id === active)!;
  const sugs = loading ? [] : data?.suggestions ?? [];

  return (
    <div className="flex min-w-0 flex-col gap-3" aria-live="polite">
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Pick a sample message">
        {HERO_SAMPLES.map((s) => (
          <button key={s.id} role="tab" aria-selected={s.id === active} onClick={() => setActive(s.id)}
            className={`rounded-full border px-3 py-1.5 text-[13px] font-medium ${s.id === active ? "border-accent bg-accent text-accent-fg" : "border-line bg-surface hover:border-accent"}`}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-sunken p-4 text-sm">
        <p className="mb-1.5 font-mono text-[11px] text-muted">{sample.message.from} · {sample.message.source}</p>
        <p><Highlighted text={sample.message.body} terms={sugs.flatMap((s) => s.evidence)} /></p>
      </div>

      {error && <p className="rounded-lg bg-bad-soft p-3 text-sm text-bad">{error}</p>}
      {loading && <div className="rounded-2xl border border-dashed border-line p-6 font-mono text-sm text-muted">Reading message… matching candidates… checking the rules…</div>}

      {sugs.map((s) => {
        const cand = data!.candidates.find((c) => c.id === s.candidateId);
        const blocked = s.flags.some((f) => f.severity === "block");
        const rows = [
          ["Candidate", cand ? `${cand.name} · ${cand.role}` : s.mention ? `“${s.mention}” (unclear)` : "Unknown"],
          ...(s.action === "move_stage" ? [["Stage", cand ? `${cand.stage} → ${s.nextStage ?? "?"}` : s.nextStage ?? "Not stated"]] : []),
          ...(s.timing ? [["Timing", s.timing.text]] : []),
          ...(s.skills.length ? [["Skills", s.skills.join(", ")]] : []),
        ];
        const flags = s.flags.filter((f) => f.kind !== "missing_timing");
        return (
          <div key={s.id} className="overflow-hidden rounded-2xl border border-line bg-surface text-sm shadow-[0_18px_50px_-30px_rgba(0,0,0,.45)]">
            <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-2.5">
              <b className="font-display">{ACTION[s.action]}</b>
              <span className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] uppercase tracking-wide ${blocked ? "bg-bad-soft text-bad" : "bg-warn-soft text-warn"}`}>
                {blocked ? "Needs your input" : "Needs approval"}
              </span>
            </div>
            <dl className="grid grid-cols-[90px_1fr]">
              {rows.map(([k, v]) => (
                <div key={k} className="contents">
                  <dt className="border-b border-line px-4 py-2 text-muted">{k}</dt>
                  <dd className="min-w-0 border-b border-line px-4 py-2 font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            {(flags.length > 0 || s.hint) && (
              <ul className="flex flex-col gap-1.5 p-3">
                {s.hint && <li className="rounded-lg bg-warn-soft px-3 py-2 text-[13px]">{s.hint}</li>}
                {flags.map((f) => (
                  <li key={f.kind} className={`rounded-lg px-3 py-2 text-[13px] ${SEV[f.severity].box}`}>
                    <strong className={`mr-1.5 font-mono text-[10px] uppercase tracking-wide ${SEV[f.severity].tag}`}>{SEV[f.severity].label}</strong>
                    {f.message}
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
      <p className="text-xs text-muted">This is the real pipeline running on sample data. Nothing is saved.</p>
    </div>
  );
}
