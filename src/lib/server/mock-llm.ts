import type { ExtractedUpdate, Extraction, Stage } from "../types";

// Stand-in for the LLM. Stage 2 replaces this file with a real model call.
// It follows the same contract as the real model:
//   - input is ONLY the message text (no database, no candidate list)
//   - output is an Extraction with an evidence quote for every field
// A small first-name dictionary stands in for the model's ability to spot names.

const FIRST_NAMES = ["Sarah", "Omar", "Ali", "Priya", "Jonas", "Emma", "Michael", "Fatima", "Lucas", "Daniel"];

const SKILLS = ["Python", "AWS", "Go", "Kubernetes", "React", "SQL", "Java", "TypeScript", "Terraform", "Figma", "GCP", "Azure", "Node.js"];

const NOT_SURNAME = new Set([...SKILLS, "I", "Hi", "Also", "Please", "Not", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);

const STAGE_PATTERNS: [RegExp, Stage][] = [
  [/\b(make (?:her|him|them) an offer|offer stage|offer)\b/i, "Offer"],
  [/\bfinal (?:round|interview)\b/i, "Final Interview"],
  [/\btechnical interview(?: round)?\b|\btech(?:nical)? (?:round|interview)\b/i, "Technical Interview"],
  [/\b(?:phone )?screen(?:ing)?(?: call)?\b/i, "Screen"],
];

const TIMING =
  /\b(today|tomorrow|next week|this week|(?:mon|tues|wednes|thurs|fri|satur|sun)day(?: \d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)?(?: any time after \d{1,2}(?:am|pm))?|\d{1,2} (?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)\b/gi;

const REJECT = /\b(reject\w*|not moving forward|won't be moving forward|didn't (?:show|turn) up|no[- ]show)\b/i;
const MOVE = /\bmove (?:him|her|them|me)\b|\bprogress (?:him|her|them)\b/i;
const NOTE_SENTENCE = /\b(notice period|salary|mentioned|prefers?|relocat\w*)\b/i;
const ROLE_HINT = /\b(backend|frontend|data|devops|design(?:er)?)\b/i;

const NAME_RE = new RegExp(`\\b(${FIRST_NAMES.join("|")})(?:\\s+([A-Z][a-z]+))?\\b`);

function splitSentences(text: string) {
  return text.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter(Boolean);
}

function findName(sentence: string) {
  const m = sentence.match(NAME_RE);
  if (!m) return null;
  const surname = m[2] && !NOT_SURNAME.has(m[2]) ? m[2] : null;
  return { name: surname ? `${m[1]} ${surname}` : m[1], evidence: surname ? `${m[1]} ${surname}` : m[1] };
}

function extractGroup(text: string, mention: { name: string; evidence: string } | null): ExtractedUpdate {
  const stageHit = STAGE_PATTERNS.map(([re, stage]) => ({ m: text.match(re), stage })).find((x) => x.m);
  const rejectHit = text.match(REJECT);
  const timingHit = (text.match(TIMING) ?? []).find((t) => !/^today$/i.test(t)) ?? null; // "today" = when the note was written
  const skills = SKILLS.flatMap((s) => {
    const m = text.match(new RegExp(`\\b${s.replace(".", "\\.")}\\b`, "i"));
    return m ? [{ value: s, evidence: m[0] }] : [];
  });
  const noteSentences = splitSentences(text).filter((s) => NOTE_SENTENCE.test(s));
  const role = text.match(ROLE_HINT)?.[1] ?? null;

  const action = rejectHit ? "reject_candidate" : stageHit || MOVE.test(text) ? "move_stage" : skills.length || noteSentences.length ? "add_note" : "no_update";

  return {
    action,
    candidate: mention ? { name: mention.name, roleHint: role, evidence: mention.evidence } : null,
    nextStage: action === "move_stage" && stageHit ? { value: stageHit.stage, evidence: stageHit.m![0] } : null,
    timing: action === "move_stage" && timingHit ? { value: timingHit, evidence: timingHit } : null,
    skills,
    note: noteSentences.length ? { value: noteSentences.join(" "), evidence: noteSentences.join(" … ") } : null,
  };
}

export async function mockExtract(text: string): Promise<Extraction> {
  // Group sentences by the person they talk about; pronouns stay with the last name mentioned.
  const groups: { mention: { name: string; evidence: string } | null; sentences: string[] }[] = [];
  for (const sentence of splitSentences(text)) {
    const found = findName(sentence);
    const last = groups[groups.length - 1];
    if (found && (!last || last.mention?.name.split(" ")[0] !== found.name.split(" ")[0])) {
      groups.push({ mention: found, sentences: [sentence] });
    } else if (last) {
      last.sentences.push(sentence);
    } else {
      groups.push({ mention: null, sentences: [sentence] });
    }
  }
  const updates = groups.map((g) => extractGroup(g.sentences.join(" "), g.mention)).filter((u) => u.action !== "no_update");
  return { updates };
}
