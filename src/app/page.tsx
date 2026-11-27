import Link from "next/link";
import { HeroDemo } from "@/components/HeroDemo";

const wrap = "mx-auto max-w-6xl px-4 md:px-6";

const STEPS = [
  { title: "Send it the message", body: "Paste an email, Slack message or interview note. Later: forward emails or connect Gmail." },
  { title: "AI drafts the update", body: "It finds the candidate, the next stage, the timing and the skills, and quotes the exact words it used." },
  { title: "You approve it", body: "Check the draft, fix anything, then approve. Only then does the candidate record change." },
];

const CATCHES = [
  { label: "Two people with the same name", body: "“Move Sarah forward” when you have two Sarahs. It asks which one, and suggests the likely match." },
  { label: "Vague instructions", body: "“Let’s move him forward.” Forward to what? It flags the missing stage instead of guessing." },
  { label: "Several updates in one message", body: "“Make Priya an offer, and reject Jonas.” You get two separate updates to review." },
  { label: "Candidates pushing themselves", body: "A candidate writes “move me to the offer stage”. It flags this and asks you to double-check." },
];

const GUARDRAILS = [
  ["Every detail has a source", "The AI must quote the words each field came from. If the quote isn’t in the message, that field is thrown away."],
  ["The AI can’t change records", "It only drafts. Approving is a human action, and every decision is logged with who made it."],
  ["Hidden instructions are blocked", "Emails that try to give the AI orders (“ignore previous instructions…”) are flagged and can’t be approved."],
  ["Personal details stay out", "Things like age, marriage or health are removed from notes. They must never influence hiring."],
  ["Rules beat the model", "Skipping stages, moving backwards or acting on outdated info is caught by plain code, not left to the AI."],
  ["No hiring decisions", "It never scores, ranks or recommends candidates. It only keeps records accurate."],
];


const FAQ = [
  ["Does Hirelog make hiring decisions?", "No. It never scores, ranks or recommends candidates. It only drafts record updates from what your team already decided, and a person approves each one."],
  ["Does it read my whole inbox?", "No. Signing in gives us only your name and email. Inbox connection will be optional, read-only and limited to emails you mark for Hirelog."],
  ["What if the AI gets something wrong?", "You see every draft before it’s saved, with the exact words it was based on. You can edit or reject it, and the reason is logged so mistakes can be measured and fixed."],
  ["Which hiring systems does it work with?", "Right now it updates its own built-in candidate records. Connecting to tools like Greenhouse or Ashby would come later."],
  ["Can I use it with my own account?", "Sign-in with Google or Microsoft is coming soon. You’ll get your own private workspace."],
];

export default function Home() {
  return (
    <>
      {/* Hero */}
      <section className={`${wrap} grid items-center gap-10 py-10 md:py-20 lg:grid-cols-[1.05fr_1fr]`}>
        <div className="flex flex-col gap-5">
          <h1 className="font-display text-[2.1rem] leading-[1.08] font-extrabold tracking-tight sm:text-4xl md:text-5xl">
            Stop copying emails into your ATS.
          </h1>
          <p className="max-w-[56ch] text-lg text-muted">
            Hirelog reads recruiter emails, interview notes and candidate replies, then drafts the update for your hiring system. You check it and approve it in one click.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/app" className="rounded-lg bg-accent px-5 py-3 font-medium text-accent-fg">Try the live demo</Link>
            <Link href="#how" className="rounded-lg border border-line bg-surface px-5 py-3 font-medium">See how it works</Link>
          </div>
          <p className="text-sm text-muted">No sign-up needed. Pick a sample message to see it work.</p>
        </div>
        <HeroDemo />
      </section>

      {/* Problem */}
      <section className="border-y border-line bg-surface">
        <div className={`${wrap} grid gap-8 py-14 md:grid-cols-[1fr_1.3fr]`}>
          <div className="flex flex-col gap-3">
            <h2 className="font-display text-3xl font-bold">Recruiting runs on copy and paste</h2>
            <p className="text-muted">Updates arrive in emails, chats and notes. Someone has to retype them into candidate records. It’s slow, details get lost, and candidates wait.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-line p-5">
              <p className="font-display text-4xl font-extrabold tabular-nums">17.7 hrs</p>
              <p className="mt-1 text-sm text-muted">of admin work per vacancy, on average, in a 2025 survey of 748 UK HR leaders.</p>
            </div>
            <div className="rounded-xl border border-line p-5">
              <p className="font-display text-4xl font-extrabold tabular-nums">61%</p>
              <p className="mt-1 text-sm text-muted">of those HR leaders said manual data entry delays their recruitment.</p>
            </div>
            <p className="text-xs text-muted sm:col-span-2">These figures describe recruitment admin in general, not ATS updating time specifically.</p>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className={`${wrap} scroll-mt-20 py-16`}>
        <h2 className="font-display text-3xl font-bold">How it works</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex flex-col gap-2 rounded-xl border border-line bg-surface p-5">
              <span className="grid size-8 place-items-center rounded-full bg-accent-soft font-mono text-sm font-medium text-accent">{i + 1}</span>
              <h3 className="font-display text-lg font-bold">{s.title}</h3>
              <p className="text-sm text-muted">{s.body}</p>
            </li>
          ))}
        </ol>

        <h3 className="mt-14 font-display text-xl font-bold">It asks when it isn’t sure</h3>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {CATCHES.map((c) => (
            <div key={c.label} className="rounded-xl bg-sunken p-5">
              <p className="font-semibold">{c.label}</p>
              <p className="mt-1 text-sm text-muted">{c.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Safety */}
      <section id="safety" className="scroll-mt-20 border-y border-line bg-surface">
        <div className={`${wrap} py-16`}>
          <h2 className="font-display text-3xl font-bold">Built so people stay in charge</h2>
          <p className="mt-2 max-w-[60ch] text-muted">Hiring affects people’s lives. Recruitment AI counts as high-risk under the EU AI Act, so these guardrails are part of the core design.</p>
          <div className="mt-8 grid gap-x-8 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
            {GUARDRAILS.map(([t, b]) => (
              <div key={t} className="border-l-2 border-accent pl-4">
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-muted">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it's built */}
      <section id="build" className={`${wrap} scroll-mt-20 py-16`}>
        <h2 className="font-display text-3xl font-bold">How it’s built</h2>
        <p className="mt-2 max-w-[60ch] text-muted">The AI does one job: read text and return structured data with quotes. Everything after that is ordinary code you can test.</p>
        <div className="mt-8">
          <ol className="flex flex-col items-stretch gap-2 text-sm lg:flex-row">
            {["Message", "AI extracts JSON + quotes", "Check the quotes", "Match the candidate", "Apply the rules", "You approve", "Record + audit log"].map((s, i, a) => (
              <li key={s} className="flex flex-1 flex-col items-stretch gap-2 lg:flex-row lg:items-center">
                <span className={`flex-1 rounded-lg border px-3 py-3 text-center ${i === 1 || i === 5 ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}>{s}</span>
                {i < a.length - 1 && <span aria-hidden className="text-center text-accent"><span className="lg:hidden">↓</span><span className="hidden lg:inline">→</span></span>}
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-line bg-surface p-5">
            <h3 className="font-semibold">Stack</h3>
            <p className="mt-1 text-sm text-muted">Next.js and React on the front. Server-side pipeline for validation, matching and rules. Python FastAPI, an LLM and Postgres come next.</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <h3 className="font-semibold">Measured, not guessed</h3>
            <p className="mt-1 text-sm text-muted">A labelled set of test emails scores every change. The key number is the wrong-update rate: how often a confident suggestion is wrong.</p>
          </div>
          <div className="rounded-xl border border-line bg-surface p-5">
            <h3 className="font-semibold">Audit trail</h3>
            <p className="mt-1 text-sm text-muted">The log keeps what the AI proposed, what the recruiter changed and who approved it. Those edits show where the AI needs to improve.</p>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className={`${wrap} scroll-mt-20 py-16`}>
        <h2 className="font-display text-3xl font-bold">Questions</h2>
        <div className="mt-6 flex max-w-3xl flex-col divide-y divide-line border-y border-line">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {q}
                <span aria-hidden className="text-xl text-accent transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 max-w-[65ch] text-muted">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="bg-accent">
        <div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-12`}>
          <div>
            <h2 className="font-display text-2xl font-bold text-accent-fg">See it handle a real-looking inbox</h2>
            <p className="mt-1 text-accent-fg/80">Six sample messages, including a tricky one or two.</p>
          </div>
          <div className="flex flex-wrap gap-3"><Link href="/app" className="rounded-lg bg-surface px-5 py-3 font-medium text-fg">Open the demo</Link></div>
        </div>
      </section>
    </>
  );
}
