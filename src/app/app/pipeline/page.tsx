"use client";

import { PageHeader } from "@/components/ui";
import { useStore } from "@/lib/store";
import { STAGES } from "@/lib/types";

export default function Pipeline() {
  const { state } = useStore();
  if (!state) return <PageHeader title="Pipeline" sub="Loading…" />;

  const lastApproved = state.log.find((l) => l.decision === "Approved" && l.at > new Date(Date.now() - 3_600_000).toISOString());
  const active = state.candidates.filter((c) => c.status === "active");
  const rejected = state.candidates.filter((c) => c.status === "rejected");

  return (
    <>
      <PageHeader title="Pipeline" sub={`${active.length} active candidates in the demo ATS`} />
      <div className="flex flex-col gap-4 p-4 md:p-6">
        <div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {STAGES.map((stage) => {
              const list = active.filter((c) => c.stage === stage);
              return (
                <section key={stage} className="flex flex-col gap-2 rounded-xl bg-sunken p-3 lg:min-h-72">
                  <h2 className="flex justify-between text-sm font-semibold text-muted">{stage} <span className="font-mono">{list.length}</span></h2>
                  {list.length === 0 && <p className="text-xs text-muted">Nobody here yet.</p>}
                  {list.map((c) => {
                    const fresh = lastApproved?.candidate === c.name;
                    return (
                      <article key={c.id} className={`flex flex-col gap-1 rounded-lg border bg-surface p-3 text-sm ${fresh ? "border-accent ring-4 ring-accent-soft" : "border-line"}`}>
                        <b>{c.name}</b>
                        <span className="text-muted">{c.role}</span>
                        {c.skills.length > 0 && <span className="text-xs text-muted">{c.skills.join(" · ")}</span>}
                        {c.nextStep && <span className="font-mono text-[11px] text-accent">Next: {c.nextStep}</span>}
                        {c.notes.map((n) => <span key={n} className="text-xs">{n}</span>)}
                        <span className="font-mono text-[11px] text-muted">{c.id}</span>
                        {fresh && <span className="font-mono text-[11px] text-accent">Just updated via Hirelog</span>}
                      </article>
                    );
                  })}
                </section>
              );
            })}
          </div>
        </div>
        {rejected.length > 0 && (
          <section className="rounded-xl border border-line bg-surface p-4 text-sm">
            <h2 className="mb-2 font-semibold text-muted">Rejected ({rejected.length})</h2>
            <ul className="flex flex-wrap gap-2">
              {rejected.map((c) => <li key={c.id} className="rounded-md bg-sunken px-2 py-1">{c.name} <span className="text-muted">· left at {c.stage}</span></li>)}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
