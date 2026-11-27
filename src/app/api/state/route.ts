import { getState } from "@/lib/server/store";
import { respond } from "../_respond";

export const dynamic = "force-dynamic";
export const GET = () => respond(getState);
