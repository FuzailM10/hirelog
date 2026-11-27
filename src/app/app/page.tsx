"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Highlighted } from "@/components/Highlighted";
import { SuggestionCard } from "@/components/SuggestionCard";
import { Button, PageHeader } from "@/components/ui";
import { fmtTime, useStore } from "@/lib/store";
import type { SenderType } from "@/lib/types";

const PASTE_EXAMPLE = "Spoke with Jonas today, solid Go and Kubernetes. Please book him a screen call on Monday.";

export default function ReviewQueue() {
  const { state, error, clearError, addMessage, busy } = useStore();
  const [selected, setSelected] = useState<string>("m1");
  const [draft, setDraft] = useState(PASTE_EXAMPLE);
  const [sender, setSender] = useState<SenderType>("recruiter");
  const [showGuide, setShowGuide] = useState(true);

  useEffect(() => {
    try {
      if (localStorage.getItem("hd-guide-hidden") === "1") setShowGuide(false);
    } catch {}
  }, []);
  const hideGuide = () => {
    setShowGuide(false);
    try { localStorage.setItem("hd-guide-hidden", "1"); } catch {}
  };

  if (!state) {
    return (
      <>
        <PageHeader title="Review queue" sub="Loading…" />
        {error && <p className="m-6 rounded-lg bg-bad-soft p-3 text-sm text-bad">{error}</p>}
      </>
    );
  }

  const messages = state.messages; // oldest first, like a to-do list
  const msg = state.messages.find((m) => m.id === selected);
  const sugs = state.suggestions.filter((s) => s.messageId === selected);
  const pendingFor = (id: string) => state.suggestions.filter((s) => s.messageId === id && s.status === "pending").length;
  const totalPending = state.suggestions.filter((s) => s.status === "pending").length;

  const nextPending = messages.find((m) => m.id !== selected && pendingFor(m.id) > 0);
  const thisDone = !!msg && pendingFor(msg.id) === 0 && sugs.length > 0;

  async function runPaste() {
    const id = await addMessage({ text: draft, senderType: sender });
    if (id) setSelected(id);
  }

  return (
    <>
      <PageHeader title="Review queue" sub={`${totalPending} suggested update${totalPending === 1 ? "" : "s"} waiting`} />
      {showGuide && (
        <div className="mx-4 mt-3 flex flex-col gap-3 rounded-xl border border-accent bg-accent-soft p-4 md:mx-6">
          <div className="flex items-start justify-between gap-3">
            <p className="font-display font-bold">Welcome! You’re Amira, a recruiter with 6 new messages.</p>
            <button onClick={hideGuide} className="text-sm text-muted underline underline-offset-2 hover:text-fg">Got it, hide this</button>
          </div>
          <ol className="grid gap-2 text-sm sm:grid-cols-3">
            <li><b>1. Pick a message</b> from the list. Start with the first one.</li>
            <li><b>2. Read the AI’s draft.</b> The green box tells you what to do.</li>
            <li><b>3. Approve, fix or reject.</b> Then see the result in Pipeline.</li>
          </ol>
        </div>
      )}
      {totalPending === 0 && (
        <div className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-good bg-good-soft p-4 md:mx-6">
          <p><b>All caught up!</b> Every message has been handled.</p>
          <div className="flex gap-3 text-sm">
            <Link href="/app/pipeline" className="rounded-lg bg-accent px-3.5 py-2 font-medium text-accent-fg">See the Pipeline</Link>
            <Link href="/app/activity" className="rounded-lg border border-line bg-surface px-3.5 py-2 font-medium">See the Activity log</Link>
          </div>
        </div>
      )}
      <div className="grid gap-4 p-4 md:p-6 lg:grid-cols-[300px_1fr]">
        <div role="listbox" aria-label="Incoming messages" className="flex max-h-72 flex-col gap-2 overflow-y-auto lg:max-h-none lg:overflow-visible">
          <button role="option" aria-selected={selected === "paste"} onClick={() => setSelected("paste")}
            className={`rounded-xl border border-dashed p-3 text-left text-sm ${selected === "paste" ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}>
            <b>+ Paste an email or note</b>
            <span className="block text-muted">Turn any text into an update</span>
          </button>
          {messages.map((m) => {
            const n = pendingFor(m.id);
            const total = state.suggestions.filter((s) => s.messageId === m.id).length;
            return (
              <button key={m.id} role="option" aria-selected={selected === m.id} onClick={() => setSelected(m.id)}
                className={`rounded-xl border p-3 text-left text-sm ${selected === m.id ? "border-accent bg-accent-soft" : "border-line bg-surface hover:border-accent"}`}>
                <span className="flex justify-between gap-2 font-semibold">
                  <span className="truncate">{m.from}</span>
                  <span className="font-mono text-xs font-normal text-muted">{fmtTime(m.receivedAt)}</span>
                </span>
                <span className="mt-0.5 line-clamp-2 text-muted">{m.body}</span>
                <span className={`mt-1 block font-mono text-[11px] ${n ? "text-warn" : "text-muted"}`}>
                  {total === 0 ? "No update found" : n ? `${n} to review` : "All done ✓"}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          {error && (
            <div className="flex items-start justify-between gap-3 rounded-lg bg-bad-soft p-3 text-sm text-bad">
              <span>{error}</span>
              <button onClick={clearError} className="text-xs underline">Dismiss</button>
            </div>
          )}

          {selected === "paste" && (
            <div className="flex flex-col gap-3">
              <label htmlFor="paste" className="text-sm text-muted">Paste an email, Slack message or interview note</label>
              <textarea id="paste" value={draft} onChange={(e) => setDraft(e.target.value)} rows={5} className="w-full rounded-xl border border-line bg-surface p-3" />
              <div className="flex flex-wrap items-center gap-3">
                <label htmlFor="sender" className="text-sm text-muted">Who wrote it?</label>
                <select id="sender" value={sender} onChange={(e) => setSender(e.target.value as SenderType)} className="rounded-md border border-line bg-surface px-2 py-1.5 text-sm">
                  <option value="recruiter">Me (recruiter)</option>
                  <option value="hiring_manager">Hiring manager</option>
                  <option value="candidate">A candidate</option>
                </select>
                <Button variant="primary" onClick={runPaste} disabled={busy}>{busy ? "Reading…" : "Read and suggest updates"}</Button>
              </div>
            </div>
          )}

          {msg && (
            <>
              <div className="rounded-xl bg-sunken p-4">
                <p className="mb-1.5 font-mono text-xs text-muted">{msg.from} · {fmtTime(msg.receivedAt)} · {msg.source}</p>
                <p><Highlighted text={msg.body} terms={sugs.flatMap((s) => s.evidence)} /></p>
                <p className="mt-2 text-xs text-muted">Highlighted words are the evidence the AI quoted.</p>
              </div>
              {sugs.length === 0 && (
                <p className="rounded-xl border border-dashed border-line p-5 text-sm text-muted">No candidate update found in this message. Nothing to review.</p>
              )}
              {sugs.length > 1 && <p className="text-sm text-muted">This message contains {sugs.length} separate updates. Review each one.</p>}
              {sugs.map((s) => <SuggestionCard key={s.id} s={s} candidates={state.candidates} />)}
              {thisDone && nextPending && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface p-4">
                  <p className="text-sm"><b>Done with this one.</b> {totalPending} left to review.</p>
                  <Button variant="primary" onClick={() => setSelected(nextPending.id)}>Next message →</Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
