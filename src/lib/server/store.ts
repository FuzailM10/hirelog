import { RECRUITER, seedCandidates, seedLog, seedMessages } from "../sample-data";
import type { AppState, Candidate, FieldEdit, LogEntry, Message, SenderType, Suggestion, SuggestionFields, SuggestionPatch } from "../types";
import { mockExtract } from "./mock-llm";
import { buildSuggestions, checkRules, normalizeTiming, type Extractor } from "./pipeline";

// Server-side in-memory "database". Stage 3 swaps this for Postgres with the same functions.
// Node runs one request handler at a time per tick, and every write below is synchronous,
// so each approve/reject is all-or-nothing (Postgres will use a real transaction).

const extractor: Extractor = mockExtract; // Stage 2: swap for the real LLM extractor

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

type DB = AppState;
const g = globalThis as unknown as { __hiredraft?: Promise<DB> };

async function seed(): Promise<DB> {
  const candidates = seedCandidates();
  const messages = seedMessages();
  const suggestions: Suggestion[] = [];
  for (const m of messages) suggestions.push(...(await buildSuggestions(m, candidates, extractor)));
  return { candidates, messages, suggestions, log: seedLog() };
}

const db = () => (g.__hiredraft ??= seed());
const uid = () => Math.random().toString(36).slice(2, 10);

function refreshFlags(d: DB, s: Suggestion) {
  if (s.status !== "pending") return s;
  const message = d.messages.find((m) => m.id === s.messageId)!;
  s.flags = [...s.pipelineFlags, ...checkRules(s, { candidates: d.candidates, message, matches: s.matches, basedOnStage: s.basedOnStage })];
  return s;
}

export async function getState(): Promise<AppState> {
  const d = await db();
  d.suggestions.forEach((s) => refreshFlags(d, s));
  return structuredClone(d);
}

export async function reset() {
  g.__hiredraft = seed();
  return getState();
}

export async function addMessage(input: { text: string; from?: string; senderType?: SenderType; fromEmail?: string }) {
  const text = input.text?.trim();
  if (!text) throw new ApiError(400, "Paste some text first.");
  if (text.length > 5000) throw new ApiError(400, "That message is too long. Keep it under 5,000 characters.");
  const d = await db();
  const message: Message = {
    id: "p-" + uid(),
    from: input.from?.trim() || `${RECRUITER} (pasted)`,
    fromEmail: input.fromEmail?.trim() || undefined,
    senderType: input.senderType ?? "recruiter",
    source: "Pasted",
    receivedAt: new Date().toISOString(),
    subject: text.slice(0, 40),
    body: text,
  };
  d.messages.push(message);
  d.suggestions.push(...(await buildSuggestions(message, d.candidates, extractor)));
  return { messageId: message.id, state: await getState() };
}

function findPending(d: DB, id: string) {
  const s = d.suggestions.find((x) => x.id === id);
  if (!s) throw new ApiError(404, "That suggestion no longer exists.");
  if (s.status !== "pending") throw new ApiError(409, `This suggestion was already ${s.status}.`);
  return s;
}

export async function editSuggestion(id: string, patch: SuggestionPatch) {
  const d = await db();
  const s = findPending(d, id);
  if (patch.candidateId !== undefined) {
    const c = d.candidates.find((x) => x.id === patch.candidateId);
    if (!c) throw new ApiError(400, "Unknown candidate.");
    s.candidateId = c.id;
    s.matchBasis = "human";
    s.basedOnStage = c.stage;
  }
  if (patch.action) s.action = patch.action;
  if (patch.nextStage) s.nextStage = patch.nextStage;
  if (patch.timingText !== undefined) {
    const message = d.messages.find((m) => m.id === s.messageId)!;
    s.timing = patch.timingText.trim() ? normalizeTiming(patch.timingText.trim(), message.receivedAt) : null;
  }
  refreshFlags(d, s);
  return getState();
}

export async function refreshSuggestion(id: string) {
  const d = await db();
  const s = findPending(d, id);
  const message = d.messages.find((m) => m.id === s.messageId)!;
  const fresh = (await buildSuggestions(message, d.candidates, extractor)).find(
    (x) => x.mention === s.mention || x.candidateId === s.candidateId,
  );
  if (!fresh) throw new ApiError(409, "The AI no longer finds an update here. Reject this suggestion.");
  // Keep the human's candidate pick if they made one.
  if (s.matchBasis === "human") { fresh.candidateId = s.candidateId; fresh.matchBasis = "human"; }
  const cand = d.candidates.find((c) => c.id === fresh.candidateId);
  fresh.basedOnStage = cand?.stage ?? null;
  fresh.id = s.id;
  d.suggestions[d.suggestions.indexOf(s)] = refreshFlags(d, fresh);
  return getState();
}

function describe(f: SuggestionFields, candidates: Candidate[]) {
  return {
    action: f.action.replace("_", " "),
    candidate: candidates.find((c) => c.id === f.candidateId)?.name ?? "none",
    nextStage: f.nextStage ?? "none",
    timing: f.timing?.text ?? "none",
  };
}

function diff(a: SuggestionFields, b: SuggestionFields, candidates: Candidate[]): FieldEdit[] {
  const x = describe(a, candidates), y = describe(b, candidates);
  return (Object.keys(x) as (keyof typeof x)[]).filter((k) => x[k] !== y[k]).map((k) => ({ field: k, from: x[k], to: y[k] }));
}

export async function approve(id: string, acknowledged: boolean) {
  const d = await db();
  const s = refreshFlags(d, findPending(d, id));
  const blocking = s.flags.filter((f) => f.severity === "block");
  if (blocking.length) throw new ApiError(409, blocking[0].message);
  if (s.flags.some((f) => f.severity === "confirm") && !acknowledged) throw new ApiError(400, "Tick “I checked this” before approving.");

  const cand = d.candidates.find((c) => c.id === s.candidateId)!;
  const message = d.messages.find((m) => m.id === s.messageId)!;
  const from = cand.stage;
  let change = "";

  if (s.action === "move_stage" && s.nextStage) {
    cand.stage = s.nextStage;
    cand.nextStep = s.timing ? `${s.nextStage} · ${s.timing.text}` : s.nextStage;
    change = `${from} → ${s.nextStage}${s.timing ? ` (${s.timing.text})` : ""}`;
  } else if (s.action === "reject_candidate") {
    cand.status = "rejected";
    cand.nextStep = undefined;
    change = `Rejected at ${from}`;
  } else {
    change = "Added note";
  }
  cand.skills = Array.from(new Set([...cand.skills, ...s.skills]));
  if (s.note) cand.notes.push(s.note);
  if (s.skills.length) change += ` · skills: ${s.skills.join(", ")}`;

  s.status = "approved";
  const entry: LogEntry = {
    id: uid(), at: new Date().toISOString(), candidate: cand.name, change, source: message.source,
    decision: "Approved", decidedBy: RECRUITER, edits: diff(s.original, s, d.candidates), flagsAtDecision: s.flags.map((f) => f.kind),
  };
  d.log.unshift(entry);
  return getState();
}

export async function reject(id: string, reason: string) {
  const d = await db();
  const s = findPending(d, id);
  const message = d.messages.find((m) => m.id === s.messageId)!;
  s.status = "rejected";
  d.log.unshift({
    id: uid(), at: new Date().toISOString(),
    candidate: d.candidates.find((c) => c.id === s.candidateId)?.name ?? s.mention ?? "Unknown",
    change: "Discarded suggestion", source: message.source, decision: "Rejected", decidedBy: RECRUITER,
    edits: [], reason: reason || "no reason given", flagsAtDecision: s.flags.map((f) => f.kind),
  });
  return getState();
}
