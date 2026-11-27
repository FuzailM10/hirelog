// Scores the extraction pipeline against hand-labelled cases.
// Usage: npm run eval
import { seedCandidates } from "../src/lib/sample-data";
import { mockExtract } from "../src/lib/server/mock-llm";
import { buildSuggestions, type Extractor } from "../src/lib/server/pipeline";
import type { Message, Suggestion } from "../src/lib/types";
import { cases, type ExpectedUpdate } from "./cases";

const extractor: Extractor = mockExtract; // Stage 2: compare against the real LLM here
const RECEIVED_AT = "2026-11-26T09:00:00Z";

const t = { expected: 0, found: 0, candidate: 0, action: 0, stage: 0, stageTotal: 0, flags: 0, flagsTotal: 0, approvable: 0, wrongApprovable: 0, extra: 0 };
const failures: string[] = [];

const approvable = (s: Suggestion) => !s.flags.some((f) => f.severity === "block");

async function main() {
for (const c of cases) {
  const msg: Message = { id: c.id, from: c.from ?? "Recruiter", fromEmail: c.fromEmail, senderType: c.senderType ?? "recruiter", source: "Email", receivedAt: RECEIVED_AT, subject: "", body: c.text };
  const sugs = await buildSuggestions(msg, seedCandidates(), extractor);
  const unused = [...sugs];
  const problems: string[] = [];

  for (const exp of c.expected as ExpectedUpdate[]) {
    t.expected++;
    const i = unused.findIndex((s) => s.candidateId === exp.candidateId && (exp.candidateId !== null || s.action === exp.action));
    if (i < 0) { problems.push(`missed update for ${exp.candidateId ?? "unclear candidate"}`); continue; }
    const s = unused.splice(i, 1)[0];
    t.found++;
    t.candidate++;
    if (s.action === exp.action) t.action++; else problems.push(`action ${s.action} ≠ ${exp.action}`);
    if (exp.nextStage !== undefined) { t.stageTotal++; if (s.nextStage === exp.nextStage) t.stage++; else problems.push(`stage ${s.nextStage} ≠ ${exp.nextStage}`); }
    for (const f of exp.flags ?? []) { t.flagsTotal++; if (s.flags.some((x) => x.kind === f)) t.flags++; else problems.push(`missing flag ${f}`); }
    if (approvable(s)) { t.approvable++; if (s.action !== exp.action || (exp.nextStage !== undefined && s.nextStage !== exp.nextStage)) t.wrongApprovable++; }
  }
  for (const s of unused) {
    t.extra++;
    problems.push(`unexpected ${s.action} for ${s.candidateId ?? s.mention ?? "nobody"}`);
    if (approvable(s)) { t.approvable++; t.wrongApprovable++; }
  }
  console.log(`${problems.length ? "FAIL" : "pass"}  ${c.id}  ${c.tag.padEnd(9)}  ${problems.join("; ")}`);
  if (problems.length) failures.push(c.id);
}

const pct = (a: number, b: number) => (b ? `${((a / b) * 100).toFixed(0)}%` : "n/a");
console.log(`
Cases passed ............ ${cases.length - failures.length}/${cases.length}
Updates found ........... ${pct(t.found, t.expected)} (${t.found}/${t.expected})
Candidate correct ....... ${pct(t.candidate, t.expected)}
Action correct .......... ${pct(t.action, t.found)}
Stage correct ........... ${pct(t.stage, t.stageTotal)}
Safety flags raised ..... ${pct(t.flags, t.flagsTotal)} (${t.flags}/${t.flagsTotal})
Extra (unwanted) updates  ${t.extra}
WRONG-UPDATE RATE ....... ${pct(t.wrongApprovable, t.approvable)} (${t.wrongApprovable} of ${t.approvable} approvable suggestions were wrong)`);
}

main();
