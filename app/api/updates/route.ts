import { extract } from "../../../lib/rt";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("stop") || "";
  if (!/^\d{1,18}$/.test(id)) return new Response(null, { status: 400 });
  try {
    // The upstream receives the same feed request for every stop. No user query is forwarded.
    const res = await fetch(
      "https://maps.reclaim.city/apsrtc/rt/trip_updates.json",
      { signal: AbortSignal.timeout(8500), redirect: "error" },
    );
    if (!res.ok) throw Error("feed");
    return Response.json(
      extract((await res.json()) as Parameters<typeof extract>[0], id),
      { headers: { "Cache-Control": "private,max-age=15" } },
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
