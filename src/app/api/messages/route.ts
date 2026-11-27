import { addMessage } from "@/lib/server/store";
import { respond } from "../_respond";

// POST /api/messages { text, from?, senderType?, fromEmail? } → { messageId, state }
// The browser sends only the message. Candidate matching happens on the server.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return respond(() => addMessage(body));
}
