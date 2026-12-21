// lib/blynk.ts
var defaultPins = "V0,V1,V2,V3,V4";
function pins(value = defaultPins) {
  const names = value.toLowerCase().split(",").map((s) => s.trim());
  if (names.length !== 5 || new Set(names).size !== 5 || !names.every((s) => /^v(0|[1-9]\d{0,2})$/.test(s)))
    throw Error("mapping");
  return names;
}
function parseSnapshot(payload, names) {
  const [people, temp, hum, lat, lon] = names.map((name) => {
    const raw = payload[name] ?? payload[name.toUpperCase()];
    const v = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;
    if (typeof v !== "number" && !(typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim())))
      throw Error("invalid");
    return Number(v);
  });
  if (![people, temp, hum, lat, lon].every(Number.isFinite) || !Number.isInteger(people) || people < 0 || people > 50 || temp < -50 || temp > 100 || hum < 0 || hum > 100 || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    throw Error("range");
  return { people, temp, hum, lat, lon };
}
async function readBlynk(secrets, request = fetch) {
  if (!secrets.BLYNK_TOKEN) return { status: "unconfigured" };
  try {
    const host = secrets.BLYNK_HOST || "blynk.cloud";
    if (!/^(?:[a-z0-9-]+\.)?blynk\.cloud$/.test(host))
      return { status: "configuration" };
    const names = pins(secrets.BLYNK_PINS);
    const read = async (action, fields = "") => {
      const url = "https://" + host + "/external/api/" + action + "?token=" + encodeURIComponent(secrets.BLYNK_TOKEN) + fields;
      const res = await request(url, {
        redirect: "error",
        signal: AbortSignal.timeout(6e3),
        headers: { "Cache-Control": "no-cache" }
      });
      if (!res.ok) throw Error("read");
      return res.json();
    };
    if (await read("isHardwareConnected") !== true)
      return { status: "offline" };
    const data = parseSnapshot(
      await read("get", "&" + names.join("&")),
      names
    );
    return { status: "ok", data, pins: names, readAt: Date.now() };
  } catch {
    return { status: "unavailable" };
  }
}

// lib/rt.ts
function extract(feed, stop) {
  const rows = [];
  for (const { tripUpdate: u } of feed.entity) {
    if (!u) continue;
    for (const s of u.stopTimeUpdate || []) {
      if (s.stopId !== stop) continue;
      rows.push({
        id: u.trip.tripId,
        day: u.trip.startDate,
        sequence: s.stopSequence,
        eta: Number(s.arrival?.time || s.departure?.time || 0) * 1e3,
        asof: Number(u.timestamp) * 1e3,
        skip: s.scheduleRelationship === "SKIPPED" || u.trip.scheduleRelationship === "CANCELED"
      });
    }
  }
  return {
    version: feed.header.feedVersion,
    time: Number(feed.header.timestamp) * 1e3,
    rows
  };
}

// app/api/updates/route.ts
async function GET(req) {
  const id = new URL(req.url).searchParams.get("stop") || "";
  if (!/^\d{1,18}$/.test(id)) return new Response(null, { status: 400 });
  try {
    const res = await fetch(
      "https://maps.reclaim.city/apsrtc/rt/trip_updates.json",
      { signal: AbortSignal.timeout(8500), redirect: "error" }
    );
    if (!res.ok) throw Error("feed");
    return Response.json(
      extract(await res.json(), id),
      { headers: { "Cache-Control": "private,max-age=15" } }
    );
  } catch {
    return new Response(null, { status: 503 });
  }
}
export {
  GET as getUpdates,
  readBlynk
};
