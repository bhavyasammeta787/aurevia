import { env } from "cloudflare:workers";
import { getChatGPTUser } from "../../chatgpt-auth";
import { readBlynk } from "../../../lib/blynk";
export const dynamic = "force-dynamic";
export async function GET() {
  const user = await getChatGPTUser();
  const headers = { "Cache-Control": "private, no-store" };
  if (!user)
    return Response.json({ status: "sign-in" }, { status: 401, headers });
  return Response.json(await readBlynk(env), { headers });
}
