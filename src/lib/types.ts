// Shared data shapes.

export const STAGES = ["Applied", "Screen", "Technical Interview", "Final Interview", "Offer"] as const;
export type Stage = (typeof STAGES)[number];

export const ACTIONS = ["move_stage", "reject_candidate", "add_note", "no_update"] as const;
export type Action = (typeof ACTIONS)[number];

export interface Candidate {
  id: string;
  name: string;
  role: string;
  stage: Stage;
  status: "active" | "rejected";
  email: string;
  skills: string[];
  notes: string[];
  nextStep?: string;
}

export type SenderType = "recruiter" | "hiring_manager" | "candidate" | "unknown";

export interface Message {
  id: string;
  from: string;
  fromEmail?: string;
  senderType: SenderType;
  source: "Email" | "Interview notes" | "Slack" | "Pasted";
  receivedAt: string; // ISO timestamp
  subject: string;
  body: string;
}

// ---------- What the AI model returns ----------
// The model sees ONLY the message text, never the database, and must quote
// the exact words ("evidence") each field came from. Ungrounded fields are dropped.

export interface Evidenced<T> {
  value: T;
  evidence: string;
}

export interface ExtractedUpdate {
  action: Action;
  candidate: { name: string; roleHint: string | null; evidence: string } | null;
  nextStage: Evidenced<Stage> | null;
  timing: Evidenced<string> | null;
  skills: Evidenced<string>[];
  note: Evidenced<string> | null;
}

export interface Extraction {
  updates: ExtractedUpdate[];
}

// ---------- What the server builds from it ----------

export type FlagKind =
  | "ambiguous"
  | "no_match"
  | "missing_stage"
  | "missing_timing"
  | "same_stage"
  | "skip_stage"
  | "backwards"
  | "already_rejected"
  | "self_advancement"
  | "injection"
  | "sensitive_removed"
  | "ungrounded_dropped"
  | "stale";

// block = can't approve until fixed; confirm = recruiter must tick "I checked this"; info = FYI
export type Severity = "block" | "confirm" | "info";

export interface Flag {
  kind: FlagKind;
  severity: Severity;
  message: string;
}

export type MatchBasis = "full_name" | "first_name" | "sender" | "human" | "none";

export interface Timing {
  text: string;
  start: string | null; // YYYY-MM-DD
  end: string | null;
}

export interface SuggestionFields {
  action: Action;
  candidateId: string | null;
  nextStage: Stage | null;
  timing: Timing | null;
  skills: string[];
  note: string | null;
}

export interface Suggestion extends SuggestionFields {
  id: string;
  messageId: string;
  status: "pending" | "approved" | "rejected";
  mention: string | null; // name as written in the message
  matches: string[];
  likelyId: string | null;
  matchBasis: MatchBasis;
  hint: string | null;
  evidence: string[]; // quotes from the message, used for highlighting
  pipelineFlags: Flag[]; // fixed at extraction time (dropped fields, removed sensitive data)
  flags: Flag[]; // pipelineFlags + rule checks, recomputed on every change
  basedOnStage: Stage | null; // candidate's stage when this was drafted
  original: SuggestionFields; // what the AI first proposed, kept for the audit log
  extracted: ExtractedUpdate; // raw model output, for transparency
}

export interface FieldEdit {
  field: string;
  from: string;
  to: string;
}

export interface LogEntry {
  id: string;
  at: string; // ISO
  candidate: string;
  change: string;
  source: string;
  decision: "Approved" | "Rejected";
  decidedBy: string;
  edits: FieldEdit[];
  reason?: string;
  flagsAtDecision: FlagKind[];
}

export interface AppState {
  candidates: Candidate[];
  messages: Message[];
  suggestions: Suggestion[];
  log: LogEntry[];
}

export interface SuggestionPatch {
  candidateId?: string;
  nextStage?: Stage;
  timingText?: string;
  action?: Action;
}
