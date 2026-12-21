import type { Sensor } from "./twin";
export type Secrets = {
  BLYNK_TOKEN?: string;
  BLYNK_HOST?: string;
  BLYNK_PINS?: string;
};
export const defaultPins = "V0,V1,V2,V3,V4";
export function pins(value = defaultPins) {
  const names = value
    .toLowerCase()
    .split(",")
    .map((s) => s.trim());
  if (
    names.length !== 5 ||
    new Set(names).size !== 5 ||
    !names.every((s) => /^v(0|[1-9]\d{0,2})$/.test(s))
  )
    throw Error("mapping");
  return names;
}
export function parseSnapshot(
  payload: Record<string, unknown>,
  names: string[],
): Sensor {
  const [people, temp, hum, lat, lon] = names.map((name) => {
    const raw = payload[name] ?? payload[name.toUpperCase()];
    const v = Array.isArray(raw) && raw.length === 1 ? raw[0] : raw;
    if (
      typeof v !== "number" &&
      !(typeof v === "string" && /^-?\d+(\.\d+)?$/.test(v.trim()))
    )
      throw Error("invalid");
    return Number(v);
  });
  if (
    ![people, temp, hum, lat, lon].every(Number.isFinite) ||
    !Number.isInteger(people) ||
    people < 0 ||
    people > 50 ||
    temp < -50 ||
    temp > 100 ||
    hum < 0 ||
    hum > 100 ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180
  )
    throw Error("range");
  return { people, temp, hum, lat, lon };
}
export async function readBlynk(secrets: Secrets, request = fetch) {
  if (!secrets.BLYNK_TOKEN) return { status: "unconfigured" } as const;
  try {
    const host = secrets.BLYNK_HOST || "blynk.cloud";
    if (!/^(?:[a-z0-9-]+\.)?blynk\.cloud$/.test(host))
      return { status: "configuration" } as const;
    const names = pins(secrets.BLYNK_PINS);
    const read = async (action: string, fields = "") => {
      const url =
        "https://" +
        host +
        "/external/api/" +
        action +
        "?token=" +
        encodeURIComponent(secrets.BLYNK_TOKEN!) +
        fields;
      const res = await request(url, {
        redirect: "error",
        signal: AbortSignal.timeout(6000),
        headers: { "Cache-Control": "no-cache" },
      });
      if (!res.ok) throw Error("read");
      return res.json();
    };
    if ((await read("isHardwareConnected")) !== true)
      return { status: "offline" } as const;
    const data = parseSnapshot(
      (await read("get", "&" + names.join("&"))) as Record<string, unknown>,
      names,
    );
    return { status: "ok", data, pins: names, readAt: Date.now() } as const;
  } catch {
    return { status: "unavailable" } as const;
  }
}
