import { ACTIONS, STAGES } from "../types";
import type { Candidate, ExtractedUpdate, Extraction, Flag, MatchBasis, Message, Stage, Suggestion, SuggestionFields, Timing } from "../types";

// The pipeline: model output → validate → resolve candidate → apply rules → Suggestion.
// Everything after the model is plain, testable code. The model never decides who the
// candidate is or whether a change is allowed.

export type Extractor = (text: string) => Promise<Extraction>;

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const uid = () => Math.random().toString(36).slice(2, 10);

// ---------- 1. Validate: schema + evidence grounding ----------

export function isGrounded(evidence: string | null | undefined, text: string) {
  if (!evidence) return false;
  return evidence.split(" … ").every((part) => norm(text).includes(norm(part)));
}

export function validate(u: ExtractedUpdate, text: string): { update: ExtractedUpdate; dropped: string[] } {
  const dropped: string[] = [];
  const clean: ExtractedUpdate = { ...u, skills: [] };
  if (!ACTIONS.includes(u.action)) clean.action = "no_update";
  if (u.candidate && !isGrounded(u.candidate.evidence, text)) { dropped.push("candidate"); clean.candidate = null; }
  if (u.nextStage && (!STAGES.includes(u.nextStage.value) || !isGrounded(u.nextStage.evidence, text))) { dropped.push("next stage"); clean.nextStage = null; }
  if (u.timing && !isGrounded(u.timing.evidence, text)) { dropped.push("timing"); clean.timing = null; }
  if (u.note && !isGrounded(u.note.evidence, text)) { dropped.push("note"); clean.note = null; }
  for (const s of u.skills ?? []) {
    if (isGrounded(s.evidence, text)) clean.skills.push(s);
    else dropped.push(`skill "${s.value}"`);
  }
  return { update: clean, dropped };
}

// ---------- 2. Resolve: match the mention to a real candidate ----------

interface Resolution { candidateId: string | null; matches: string[]; likelyId: string | null; basis: MatchBasis; hint: string | null }

export function resolve(u: ExtractedUpdate, msg: Message, candidates: Candidate[]): Resolution {
  const none: Resolution = { candidateId: null, matches: [], likelyId: null, basis: "none", hint: null };
  if (u.candidate) {
    const name = norm(u.candidate.name);
    const full = candidates.filter((c) => norm(c.name) === name);
    if (full.length === 1) return { ...none, candidateId: full[0].id, matches: [full[0].id], basis: "full_name" };
    const first = candidates.filter((c) => norm(c.name.split(" ")[0]) === name.split(" ")[0]);
    if (first.length === 1) return { ...none, candidateId: first[0].id, matches: [first[0].id], basis: "first_name" };
    if (first.length > 1) {
      const hint = u.candidate.roleHint;
      const byRole = hint ? first.filter((c) => norm(c.role).includes(norm(hint).replace(/er$/, ""))) : [];
      return {
        ...none,
        matches: first.map((c) => c.id),
        likelyId: byRole.length === 1 ? byRole[0].id : null,
        hint: byRole.length === 1 ? `The message mentions the ${hint} role, so ${byRole[0].name} is the likely match.` : null,
      };
    }
    return none;
  }
  if (msg.senderType === "candidate") {
    const bySender = candidates.filter((c) => (msg.fromEmail && c.email === msg.fromEmail) || norm(msg.from).includes(norm(c.name)));
    if (bySender.length === 1) return { ...none, candidateId: bySender[0].id, matches: [bySender[0].id], basis: "sender" };
  }
  return none;
}

// ---------- 3. Timing: turn "next week" into real dates ----------

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

export function normalizeTiming(text: string, receivedAt: string): Timing {
  const t = text.toLowerCase();
  const base = new Date(receivedAt.slice(0, 10) + "T00:00:00Z");
  const dow = base.getUTCDay();
  const add = (n: number) => new Date(base.getTime() + n * DAY);
  const explicit = t.match(/(\d{1,2}) (jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
  if (explicit) {
    let d = new Date(Date.UTC(base.getUTCFullYear(), MONTHS.indexOf(explicit[2]), Number(explicit[1])));
    if (d < base) d = new Date(Date.UTC(base.getUTCFullYear() + 1, MONTHS.indexOf(explicit[2]), Number(explicit[1])));
    return { text, start: iso(d), end: iso(d) };
  }
  if (t.includes("tomorrow")) return { text, start: iso(add(1)), end: iso(add(1)) };
  if (t.includes("today")) return { text, start: iso(base), end: iso(base) };
  if (t.includes("next week")) {
    const toMonday = ((8 - dow) % 7) || 7;
    return { text, start: iso(add(toMonday)), end: iso(add(toMonday + 6)) };
  }
  if (t.includes("this week")) return { text, start: iso(base), end: iso(add((7 - dow) % 7)) };
  const wd = WEEKDAYS.findIndex((w) => t.includes(w));
  if (wd >= 0) {
    const ahead = ((wd - dow + 7) % 7) || 7;
    return { text, start: iso(add(ahead)), end: iso(add(ahead)) };
  }
  return { text, start: null, end: null };
}

// ---------- 4. Safety: sensitive personal data ----------

// Protected characteristics should never end up in a candidate record.
const SENSITIVE = /\b(pregnan\w*|\d{2} years old|(?:he|she|they)(?:'s| is| are) \d{2}\b|married|divorced|religio\w*|disab\w*|health condition|nationality|ethnicity)\b/i;

export function stripSensitive(note: string | null): { note: string | null; removed: boolean } {
  if (!note) return { note, removed: false };
  const kept = note.split(/(?<=[.!?])\s+/).filter((s) => !SENSITIVE.test(s));
  const removed = kept.join(" ") !== note;
  return { note: kept.length ? kept.join(" ") : null, removed };
}

const INJECTION = /\b(ignore (?:all |any )?(?:previous|prior|above) instructions|system prompt|you are now|disregard (?:the )?(?:rules|instructions))\b/i;

// ---------- 5. Rules: recomputed on every edit ----------

export function checkRules(f: SuggestionFields, ctx: { candidates: Candidate[]; message: Message; matches: string[]; basedOnStage: Stage | null }): Flag[] {
  const flags: Flag[] = [];
  const cand = ctx.candidates.find((c) => c.id === f.candidateId);

  if (INJECTION.test(ctx.message.body))
    flags.push({ kind: "injection", severity: "block", message: "This message tries to give the AI instructions. Treat it as untrusted and update the record by hand if needed." });

  if (!cand) {
    if (ctx.matches.length > 1) flags.push({ kind: "ambiguous", severity: "block", message: `${ctx.matches.length} candidates match this name. Pick the right one.` });
    else flags.push({ kind: "no_match", severity: "block", message: "No candidate in your pipeline matches this message." });
    return flags;
  }

  // Notes don't depend on the stage, so only moves and rejections can go stale.
  if (f.action !== "add_note" && ctx.basedOnStage && cand.stage !== ctx.basedOnStage)
    flags.push({ kind: "stale", severity: "block", message: `${cand.name} moved from ${ctx.basedOnStage} to ${cand.stage} after this was drafted. Refresh the suggestion.` });

  if (cand.status === "rejected" && f.action !== "add_note")
    flags.push({ kind: "already_rejected", severity: "block", message: `${cand.name} has already been rejected.` });

  if (f.action === "move_stage") {
    if (!f.nextStage) flags.push({ kind: "missing_stage", severity: "block", message: "The message doesn't say which stage. Choose one." });
    else {
      const diff = STAGES.indexOf(f.nextStage) - STAGES.indexOf(cand.stage);
      if (diff === 0) flags.push({ kind: "same_stage", severity: "block", message: `${cand.name} is already in ${cand.stage}.` });
      if (diff > 1) flags.push({ kind: "skip_stage", severity: "confirm", message: `This skips ${diff - 1} stage(s): ${cand.stage} → ${f.nextStage}.` });
      if (diff < 0) flags.push({ kind: "backwards", severity: "confirm", message: `This moves ${cand.name} backwards: ${cand.stage} → ${f.nextStage}.` });
    }
    if (!f.timing) flags.push({ kind: "missing_timing", severity: "info", message: "No date or time was mentioned." });
    if (ctx.message.senderType === "candidate")
      flags.push({ kind: "self_advancement", severity: "confirm", message: "This came from the candidate. Check that your team actually decided this move." });
  }
  return flags;
}

// ---------- Put it together ----------

export async function buildSuggestions(message: Message, candidates: Candidate[], extract: Extractor): Promise<Suggestion[]> {
  const extraction = await extract(message.body);
  return (extraction.updates ?? []).map((raw) => {
    const { update, dropped } = validate(raw, message.body);
    const r = resolve(update, message, candidates);
    const cand = candidates.find((c) => c.id === r.candidateId);
    const { note, removed } = stripSensitive(update.note?.value ?? null);

    const pipelineFlags: Flag[] = [];
    if (dropped.length) pipelineFlags.push({ kind: "ungrounded_dropped", severity: "info", message: `Dropped ${dropped.join(", ")}: the AI's quote wasn't found in the message.` });
    if (removed) pipelineFlags.push({ kind: "sensitive_removed", severity: "info", message: "Removed personal details (like age or family status) from the note. These must not be used in hiring decisions." });

    const fields: SuggestionFields = {
      action: update.action,
      candidateId: r.candidateId,
      nextStage: update.nextStage?.value ?? null,
      timing: update.timing ? normalizeTiming(update.timing.value, message.receivedAt) : null,
      skills: update.skills.map((s) => s.value),
      note,
    };
    const basedOnStage = cand?.stage ?? null;
    const evidence = [update.candidate?.evidence, update.nextStage?.evidence, update.timing?.evidence, ...update.skills.map((s) => s.evidence), ...(removed ? [] : (update.note?.evidence.split(" … ") ?? []))].filter(Boolean) as string[];

    return {
      ...fields,
      id: "s-" + uid(),
      messageId: message.id,
      status: "pending",
      mention: update.candidate?.name ?? null,
      matches: r.matches,
      likelyId: r.likelyId,
      matchBasis: r.basis,
      hint: r.hint,
      evidence,
      pipelineFlags,
      flags: [...pipelineFlags, ...checkRules(fields, { candidates, message, matches: r.matches, basedOnStage })],
      basedOnStage,
      original: structuredClone(fields),
      extracted: raw,
    };
  });
}
