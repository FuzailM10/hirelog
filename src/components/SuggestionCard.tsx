"use client";

import { useState } from "react";
import { fmtDay, useStore } from "@/lib/store";
import { ACTIONS, STAGES, type Action, type Candidate, type Flag, type MatchBasis, type Stage, type Suggestion } from "@/lib/types";
import { Button, Pill } from "./ui";

const REJECT_REASONS = ["Wrong candidate", "Wrong stage", "Not an update", "Other"];
const ACTION_LABEL: Record<Action, string> = {
  move_stage: "Move to stage",
  reject_candidate: "Reject candidate",
  add_note: "Add note",
  no_update: "No update",
};
const BASIS_LABEL: Record<MatchBasis, string> = {
  full_name: "Matched full name",
  first_name: "Matched first name",
  sender: "Matched sender email",
  human: "Picked by you",
  none: "",
};

function FlagBox({ flags }: { flags: Flag[] }) {
  if (!flags.length) return null;
  const style = { block: "bg-bad-soft", confirm: "bg-warn-soft", info: "bg-sunken" } as const;
  const label = { block: "Must fix", confirm: "Check", info: "Note" } as const;
  const text = { block: "text-bad", confirm: "text-warn", info: "text-muted" } as const;
  return (
    <ul className="flex flex-col gap-1.5">
      {flags.map((f) => (
        <li key={f.kind} className={`rounded-lg px-3 py-2 text-sm ${style[f.severity]}`}>
          <strong className={`mr-1.5 font-mono text-[11px] uppercase tracking-wide ${text[f.severity]}`}>{label[f.severity]}</strong>
          {f.message}
        </li>
      ))}
    </ul>
  );
}

export function SuggestionCard({ s, candidates }: { s: Suggestion; candidates: Candidate[] }) {
  const { edit, approve, reject, refresh, busy } = useStore();
  const [editing, setEditing] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [checked, setChecked] = useState(false);
  const [timingDraft, setTimingDraft] = useState(s.timing?.text ?? "");

  const cand = candidates.find((c) => c.id === s.candidateId);
  const pending = s.status === "pending";
  const blocking = s.flags.filter((f) => f.severity === "block");
  const needsCheck = s.flags.some((f) => f.severity === "confirm");
  const canApprove = pending && !blocking.length && (!needsCheck || checked);
  const stale = s.flags.some((f) => f.kind === "stale");

  // One plain sentence telling the user what to do next.
  const todo = !pending
    ? null
    : s.flags.some((f) => f.kind === "injection")
      ? "Reject this one. The message is trying to trick the AI."
      : s.flags.some((f) => f.kind === "stale")
        ? "Click “Refresh suggestion” to update it."
        : !cand && s.matches.length > 1
          ? "Pick the right candidate below, then click Approve."
          : !cand
            ? "No matching candidate. Click Reject."
            : s.action === "move_stage" && !s.nextStage
              ? "Choose the next stage below, then click Approve."
              : blocking.length
                ? blocking[0].message
                : needsCheck
                  ? "Read the amber note, tick the box, then click Approve."
                  : "Looks complete. Click Approve, or Edit first if something’s off.";

  const status = !pending ? (
    <Pill tone={s.status === "approved" ? "good" : "bad"}>{s.status}</Pill>
  ) : blocking.length ? (
    <Pill tone="bad">Needs your input</Pill>
  ) : (
    <Pill tone="warn">Needs approval</Pill>
  );

  const row = "grid grid-cols-1 gap-1 border-b border-line px-4 py-2.5 sm:grid-cols-[130px_1fr] sm:items-center";
  const notStated = <span className="text-bad">Not stated</span>;

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface" aria-label="Suggested ATS update">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="font-display font-bold">{ACTION_LABEL[s.action]}</h2>
        {status}
      </div>

      {todo && (
        <p className="flex items-start gap-2 border-b border-line bg-accent-soft px-4 py-2.5 text-sm">
          <span aria-hidden className="font-mono text-xs font-medium text-accent">NEXT</span>
          <span>{todo}</span>
        </p>
      )}

      <dl className="text-sm">
        <div className={row}>
          <dt className="text-muted">Candidate</dt>
          <dd className="flex flex-wrap items-center justify-between gap-2">
            {cand ? (
              <span><b>{cand.name}</b> <span className="font-mono text-xs text-muted">{cand.id} · now in {cand.stage}{cand.status === "rejected" ? " (rejected)" : ""}</span></span>
            ) : s.mention ? <span>“{s.mention}” (unclear)</span> : <span className="text-bad">Nobody named</span>}
            {cand && <span className="font-mono text-[11px] text-muted">{BASIS_LABEL[s.matchBasis]}</span>}
          </dd>
        </div>

        {editing && (
          <div className={row}>
            <dt className="text-muted">Action</dt>
            <dd>
              <select id={`action-${s.id}`} aria-label="Action" className="rounded-md border border-line bg-surface px-2 py-1" value={s.action}
                onChange={(e) => edit(s.id, { action: e.target.value as Action })}>
                {ACTIONS.filter((a) => a !== "no_update").map((a) => <option key={a} value={a}>{ACTION_LABEL[a]}</option>)}
              </select>
            </dd>
          </div>
        )}

        {s.action === "move_stage" && (
          <>
            <div className={row}>
              <dt className="text-muted">Next stage</dt>
              <dd>
                {editing ? (
                  <select id={`stage-${s.id}`} aria-label="Next stage" className="rounded-md border border-line bg-surface px-2 py-1" value={s.nextStage ?? ""}
                    onChange={(e) => edit(s.id, { nextStage: e.target.value as Stage })}>
                    <option value="" disabled>Choose a stage</option>
                    {STAGES.map((st) => <option key={st}>{st}</option>)}
                  </select>
                ) : s.nextStage ? <b>{s.nextStage}</b> : notStated}
              </dd>
            </div>
            <div className={row}>
              <dt className="text-muted">Timing</dt>
              <dd className="flex flex-wrap items-center gap-2">
                {editing ? (
                  <input id={`timing-${s.id}`} aria-label="Timing" className="rounded-md border border-line bg-surface px-2 py-1" value={timingDraft}
                    placeholder="e.g. next Tuesday" onChange={(e) => setTimingDraft(e.target.value)}
                    onBlur={() => timingDraft !== (s.timing?.text ?? "") && edit(s.id, { timingText: timingDraft })} />
                ) : s.timing ? <span>{s.timing.text}</span> : notStated}
                {s.timing?.start && (
                  <span className="rounded-md bg-accent-soft px-2 font-mono text-[11px] text-accent">
                    {fmtDay(s.timing.start)}{s.timing.end && s.timing.end !== s.timing.start ? ` – ${fmtDay(s.timing.end)}` : ""}
                  </span>
                )}
              </dd>
            </div>
          </>
        )}

        {s.skills.length > 0 && (
          <div className={row}>
            <dt className="text-muted">Skills</dt>
            <dd className="flex flex-wrap gap-1">{s.skills.map((k) => <span key={k} className="rounded-md border border-line px-2 text-[13px]">{k}</span>)}</dd>
          </div>
        )}
        {s.note && (
          <div className={row}>
            <dt className="text-muted">Note to add</dt>
            <dd>{s.note}</dd>
          </div>
        )}
      </dl>

      <div className="flex flex-col gap-3 p-4">
        {pending && s.matches.length > 1 && !cand && (
          <div className="rounded-lg bg-warn-soft p-3 text-sm">
            <p><strong className="text-warn">{s.matches.length} candidates match “{s.mention}”.</strong> Which one did you mean? {s.hint}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {s.matches.map((id) => {
                const c = candidates.find((x) => x.id === id)!;
                return (
                  <button key={id} disabled={busy} onClick={() => edit(s.id, { candidateId: id })}
                    className={`rounded-lg border bg-surface px-3 py-2 text-left text-[13px] hover:border-accent ${id === s.likelyId ? "border-accent" : "border-line"}`}>
                    {c.name} {id === s.likelyId && <span className="font-mono text-[10px] text-accent">LIKELY</span>}
                    <span className="block text-xs text-muted">{c.role} · now in {c.stage}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {pending && <FlagBox flags={s.flags.filter((f) => !(f.kind === "ambiguous" && s.matches.length > 1))} />}

        {pending && s.action === "move_stage" && !s.nextStage && cand && (() => {
          const next = STAGES[STAGES.indexOf(cand.stage) + 1];
          return next ? <div><Button onClick={() => edit(s.id, { nextStage: next })} disabled={busy}>Set: {next}</Button></div> : null;
        })()}

        {pending && needsCheck && !blocking.length && (
          <label className="flex items-center gap-2 text-sm">
            <input id={`check-${s.id}`} type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="size-4 accent-[var(--accent)]" />
            I checked this and it’s correct
          </label>
        )}

        {pending && (rejecting ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted">Why reject?</span>
            {REJECT_REASONS.map((r) => (
              <Button key={r} variant="danger" disabled={busy} onClick={() => reject(s.id, r.toLowerCase())}>{r}</Button>
            ))}
            <Button onClick={() => setRejecting(false)}>Cancel</Button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button variant="primary" className="col-span-2 py-2.5 sm:col-span-1 sm:py-2" disabled={!canApprove || busy} onClick={() => approve(s.id, checked)}>Approve update</Button>
            {stale && <Button disabled={busy} onClick={() => refresh(s.id)}>Refresh suggestion</Button>}
            <Button onClick={() => setEditing((e) => !e)}>{editing ? "Done editing" : "Edit"}</Button>
            <Button variant="danger" onClick={() => setRejecting(true)}>Reject</Button>
          </div>
        ))}

        {!pending && (
          <p className="text-sm text-muted">
            {s.status === "approved" ? `Saved to ${cand?.name}'s record. See Pipeline and Activity log.` : "Nothing was changed in the ATS."}
          </p>
        )}

        <details className="text-sm">
          <summary className="cursor-pointer text-muted">What the AI returned</summary>
          <p className="mt-2 text-xs text-muted">The model only sees the message text. Every field must quote its evidence. The server checks the quotes, matches the candidate and applies the rules.</p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-sunken p-3 font-mono text-xs">{JSON.stringify(s.extracted, null, 2)}</pre>
        </details>
      </div>
    </section>
  );
}
