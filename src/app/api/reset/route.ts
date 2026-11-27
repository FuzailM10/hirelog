import { reset } from "@/lib/server/store";
import { respond } from "../_respond";

export const POST = () => respond(reset);
