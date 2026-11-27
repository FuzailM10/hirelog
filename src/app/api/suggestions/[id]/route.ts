import { ApiError, approve, editSuggestion, refreshSuggestion, reject } from "@/lib/server/store";
import { respond } from "../../_respond";

type Ctx = { params: Promise<{ id: string }> };

// PATCH /api/suggestions/:id { candidateId?, nextStage?, timingText?, action? }
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const patch = await req.json().catch(() => ({}));
  return respond(() => editSuggestion(id, patch));
}

// POST /api/suggestions/:id { op: "approve", acknowledged } | { op: "reject", reason } | { op: "refresh" }
export async function POST(req: Request, { params }: Ctx) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return respond(() => {
    if (body.op === "approve") return approve(id, !!body.acknowledged);
    if (body.op === "reject") return reject(id, String(body.reason ?? ""));
    if (body.op === "refresh") return refreshSuggestion(id);
    throw new ApiError(400, "Unknown action.");
  });
}
