import { RECRUITER, seedCandidates, seedLog, seedMessages } from "../sample-data";
import type { AppState, Candidate, FieldEdit, LogEntry, Message, SenderType, Suggestion, SuggestionFields, SuggestionPatch } from "../types";
import { mockExtract } from "./mock-llm";
import { buildSuggestions, checkRules, normalizeTiming, type Extractor } from "./pipeline";

// Demo engine. Each visitor's demo lives in their own browser and is sent with every action.
// The server holds no shared state: it runs the pipeline and the rules, then returns the new
// state. Every visitor gets a private sandbox, and nothing is lost when Vercel restarts.
// When real accounts arrive, the same functions will read and write Postgres instead.

const extractor: Extractor = mockExtract; // Stage 2: swap for the real LLM extractor

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const LIMITS = { messages: 40, suggestions: 120, log: 200, candidates: 50 };
const uid = () => Math.random().toString(36).slice(2, 10);

export async function seedState(): Promise<AppState> {
  const candidates = seedCandidates();
  const messages = seedMessages();
  const suggestions: Suggestion[] = [];
  for (const m of messages) suggestions.push(...(await buildSuggestions(m, candidates, extractor)));
  return withFreshFlags({ candidates, messages, suggestions, log: seedLog() });
}

// The state comes from the visitor's browser, so check its shape and size first.
export function checkState(x: unknown): AppState {
  const s = x as AppState;
  const ok =
    s && Array.isArray(s.candidates) && Array.isArray(s.messages) && Array.isArray(s.suggestions) && Array.isArray(s.log) &&
    s.candidates.length <= LIMITS.candidates && s.messages.length <= LIMITS.messages &&
    s.suggestions.length <= LIMITS.suggestions && s.log.length <= LIMITS.log;
  if (!ok) throw new ApiError(400, "Your demo data looks broken. Click “Reset demo” to start fresh.");
  return structuredClone(s);
}

function refreshFlags(d: AppState, s: Suggestion) {
  if (s.status !== "pending") return s;
  const message = d.messages.find((m) => m.id === s.messageId);
  if (!message) return s;
  s.flags = [...s.pipelineFlags, ...checkRules(s, { candidates: d.candidates, message, matches: s.matches, basedOnStage: s.basedOnStage })];
  return s;
}

function withFreshFlags(d: AppState): AppState {
  d.suggestions.forEach((s) => refreshFlags(d, s));
  return d;
}

export async function addMessage(d: AppState, input: { text?: string; from?: string; senderType?: SenderType; fromEmail?: string }) {
  const text = input.text?.trim();
  if (!text) throw new ApiError(400, "Paste some text first.");
  if (text.length > 5000) throw new ApiError(400, "That message is too long. Keep it under 5,000 characters.");
  if (d.messages.length >= LIMITS.messages) throw new ApiError(400, "The demo inbox is full. Click “Reset demo” to start fresh.");
  const message: Message = {
    id: "p-" + uid(),
    from: input.from?.trim() || `${RECRUITER} (pasted)`,
    fromEmail: input.fromEmail?.trim() || undefined,
    senderType: (["recruiter", "hiring_manager", "candidate"] as const).find((t) => t === input.senderType) ?? "recruiter",
    source: "Pasted",
    receivedAt: new Date().toISOString(),
    subject: text.slice(0, 40),
    body: text,
  };
  d.messages.push(message);
  d.suggestions.push(...(await buildSuggestions(message, d.candidates, extractor)));
  return { messageId: message.id, state: withFreshFlags(d) };
}

function findPending(d: AppState, id: string) {
  const s = d.suggestions.find((x) => x.id === id);
  if (!s) throw new ApiError(404, "That suggestion no longer exists.");
  if (s.status !== "pending") throw new ApiError(409, `This suggestion was already ${s.status}.`);
  return s;
}

export function editSuggestion(d: AppState, id: string, patch: SuggestionPatch) {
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
    s.timing = patch.timingText.trim() ? normalizeTiming(patch.timingText.trim().slice(0, 100), message.receivedAt) : null;
  }
  return withFreshFlags(d);
}

export async function refreshSuggestion(d: AppState, id: string) {
  const s = findPending(d, id);
  const message = d.messages.find((m) => m.id === s.messageId)!;
  const fresh = (await buildSuggestions(message, d.candidates, extractor)).find(
    (x) => x.mention === s.mention || x.candidateId === s.candidateId,
  );
  if (!fresh) throw new ApiError(409, "The AI no longer finds an update here. Reject this suggestion.");
  if (s.matchBasis === "human") { fresh.candidateId = s.candidateId; fresh.matchBasis = "human"; }
  fresh.basedOnStage = d.candidates.find((c) => c.id === fresh.candidateId)?.stage ?? null;
  fresh.id = s.id;
  d.suggestions[d.suggestions.indexOf(s)] = fresh;
  return withFreshFlags(d);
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

export function approve(d: AppState, id: string, acknowledged: boolean) {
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
  return withFreshFlags(d);
}

export function reject(d: AppState, id: string, reason: string) {
  const s = findPending(d, id);
  const message = d.messages.find((m) => m.id === s.messageId)!;
  s.status = "rejected";
  d.log.unshift({
    id: uid(), at: new Date().toISOString(),
    candidate: d.candidates.find((c) => c.id === s.candidateId)?.name ?? s.mention ?? "Unknown",
    change: "Discarded suggestion", source: message.source, decision: "Rejected", decidedBy: RECRUITER,
    edits: [], reason: reason.slice(0, 80) || "no reason given", flagsAtDecision: s.flags.map((f) => f.kind),
  });
  return withFreshFlags(d);
}
