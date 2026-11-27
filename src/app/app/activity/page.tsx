"use client";

import { PageHeader, Pill } from "@/components/ui";
import { fmtDateTime, useStore } from "@/lib/store";

const MINUTES_PER_UPDATE = 4; // assumption until we measure it with real testers

export default function Activity() {
  const { state } = useStore();
  if (!state) return <PageHeader title="Activity log" sub="Loading…" />;
  const log = state.log;
  const approved = log.filter((l) => l.decision === "Approved");
  const asIs = approved.filter((l) => l.edits.length === 0).length;
  const stats = [
    ["Suggestions decided", String(log.length)],
    ["Approved", String(approved.length)],
    ["Rejected", String(log.length - approved.length)],
    ["Approved without edits", approved.length ? `${Math.round((asIs / approved.length) * 100)}%` : "–"],
  ] as const;

  return (
    <>
      <PageHeader title="Activity log" sub="Every decision, what the AI proposed, and what you changed" />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {stats.map(([label, n]) => (
            <div key={label} className="rounded-xl border border-line bg-surface p-4">
              <div className="font-display text-2xl font-extrabold tabular-nums">{n}</div>
              <div className="text-xs text-muted">{label}</div>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted">
          Estimated time saved: about {approved.length * MINUTES_PER_UPDATE} minutes. This is an assumption of {MINUTES_PER_UPDATE} minutes per update, not a measurement.
        </p>
        <ul className="flex flex-col gap-3 md:hidden">
          {log.map((l) => (
            <li key={l.id} className="flex flex-col gap-1.5 rounded-xl border border-line bg-surface p-4 text-sm">
              <div className="flex items-center justify-between gap-2">
                <b>{l.candidate}</b>
                <Pill tone={l.decision === "Approved" ? "good" : "bad"}>{l.decision}</Pill>
              </div>
              <p>{l.change}</p>
              {l.reason && <p className="text-xs text-muted">Reason: {l.reason}</p>}
              {l.edits.map((e) => <p key={e.field} className="text-xs"><span className="text-muted">You changed {e.field}:</span> <s className="text-muted">{e.from}</s> → {e.to}</p>)}
              <p className="font-mono text-[11px] text-muted">{fmtDateTime(l.at)} · {l.source} · by {l.decidedBy}</p>
            </li>
          ))}
        </ul>
        <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface md:block">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-sunken text-xs uppercase tracking-wide text-muted">
              <tr>{["Time", "Candidate", "Change", "Your edits to the AI's draft", "Source", "Decision"].map((h) => <th key={h} className="px-3 py-2.5 font-semibold">{h}</th>)}</tr>
            </thead>
            <tbody>
              {log.map((l) => (
                <tr key={l.id} className="border-t border-line align-top">
                  <td className="whitespace-nowrap px-3 py-2.5 font-mono text-xs">{fmtDateTime(l.at)}</td>
                  <td className="px-3 py-2.5">{l.candidate}</td>
                  <td className="px-3 py-2.5">{l.change}{l.reason && <span className="block text-xs text-muted">Reason: {l.reason}</span>}</td>
                  <td className="px-3 py-2.5 text-xs">
                    {l.edits.length ? l.edits.map((e) => <div key={e.field}><span className="text-muted">{e.field}:</span> <s className="text-muted">{e.from}</s> → {e.to}</div>) : <span className="text-muted">{l.decision === "Approved" ? "None, approved as drafted" : "–"}</span>}
                  </td>
                  <td className="px-3 py-2.5">{l.source}</td>
                  <td className="px-3 py-2.5"><Pill tone={l.decision === "Approved" ? "good" : "bad"}>{l.decision}</Pill><span className="mt-1 block text-xs text-muted">by {l.decidedBy}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
