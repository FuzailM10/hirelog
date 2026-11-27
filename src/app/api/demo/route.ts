import { NextResponse } from "next/server";
import { addMessage, ApiError, approve, checkState, editSuggestion, refreshSuggestion, reject, seedState } from "@/lib/server/store";

// POST /api/demo { op, state?, ... } → { state, messageId? }
// The visitor's demo state travels with each request; the server keeps nothing between requests.
const MAX_BODY = 400_000; // characters

export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) throw new ApiError(413, "Your demo data is too large. Click “Reset demo” to start fresh.");
    let body: Record<string, unknown>;
    try { body = JSON.parse(raw || "{}"); } catch { throw new ApiError(400, "The request wasn't valid JSON."); }

    if (body.op === "init" || body.op === "reset") return NextResponse.json({ state: await seedState() });

    const state = checkState(body.state);
    const id = String(body.id ?? "");
    switch (body.op) {
      case "addMessage": return NextResponse.json(await addMessage(state, body as never));
      case "edit": return NextResponse.json({ state: editSuggestion(state, id, (body.patch ?? {}) as never) });
      case "approve": return NextResponse.json({ state: approve(state, id, !!body.acknowledged) });
      case "reject": return NextResponse.json({ state: reject(state, id, String(body.reason ?? "")) });
      case "refresh": return NextResponse.json({ state: await refreshSuggestion(state, id) });
      default: throw new ApiError(400, "Unknown action.");
    }
  } catch (e) {
    if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong on the server. Try again." }, { status: 500 });
  }
}
