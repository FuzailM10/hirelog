import { NextResponse } from "next/server";
import { HERO_SAMPLES } from "@/lib/hero-samples";
import { seedCandidates } from "@/lib/sample-data";
import { mockExtract } from "@/lib/server/mock-llm";
import { buildSuggestions } from "@/lib/server/pipeline";

// POST /api/preview { sampleId } → runs the real pipeline on a fixed sample.
// Read-only: it never touches the demo's data.
export async function POST(req: Request) {
  const { sampleId } = await req.json().catch(() => ({}));
  const sample = HERO_SAMPLES.find((s) => s.id === sampleId);
  if (!sample) return NextResponse.json({ error: "Unknown sample." }, { status: 400 });
  const candidates = seedCandidates();
  const suggestions = await buildSuggestions(sample.message, candidates, mockExtract);
  return NextResponse.json({ suggestions, candidates });
}
