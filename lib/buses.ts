export type Stop = [
  id: string,
  name: string,
  lat: number,
  lon: number,
  frequency: number,
];
type Trip = [tripId: string, number: string, type: string, stops: number[]];
export type Network = {
  stops: Stop[];
  trips: Trip[];
  start: string;
  end: string;
  version: string;
};
export type Update = {
  id: string;
  day: string;
  sequence: number;
  eta: number;
  asof: number;
  skip: boolean;
};
export type Changes = { version: string; time: number; rows: Update[] };
export type Departure = {
  id: string;
  number: string;
  type: string;
  day: string;
  at: number;
  eta?: number;
  asof?: number;
  end: string;
  origin: string;
  fromId: string;
  toId: string;
  endSeq: number;
  dest: string;
  arrival: number;
  seq: number;
};
// Only the standalone Android build embeds an offline timetable script.
export const offline =
  typeof document !== "undefined" &&
  document.documentElement.hasAttribute("data-android");
let network: Promise<Network> | undefined;
export function loadNetwork() {
  if (offline) {
    const local = (window as Window & { aureviaSchedule?: Network })
      .aureviaSchedule;
    if (!local?.trips || !local.stops)
      return Promise.reject(new Error("Timetable unavailable"));
    return Promise.resolve(local);
  }
  if (!network)
    network = fetch("/data/apsrtc.bin", { signal: AbortSignal.timeout(24000) })
      .then(async (r) => {
        if (!r.ok || !r.body) throw Error("Missing timetable");
        return new Response(
          r.body.pipeThrough(new DecompressionStream("gzip")),
        ).json() as Promise<Network>;
      })
      .catch((e) => {
        network = undefined;
        throw e;
      });
  return network;
}
const day = 86400000,
  offset = 19800000;
export const istDate = (ms: number) =>
  new Date(ms + offset).toISOString().slice(0, 10).replaceAll("-", "");
export const istTime = (ms: number) =>
  new Date(ms + offset).toISOString().slice(11, 16);
export const validFeed = (data: Network, now: number) =>
  istDate(now) >= data.start && istDate(now) <= data.end;
export const fresh = (time: number, now: number) =>
  time > 0 && now - time <= 300000 && time <= now + 30000;
export function lookup(
  net: Network,
  from: string,
  to: string,
  now: number,
  changes?: Changes,
  limit = 6,
  serviceQuery = "",
) {
  const query = serviceQuery.trim().toUpperCase();
  const i = net.stops.findIndex((s) => s[0] === from);
  const j = to ? net.stops.findIndex((s) => s[0] === to) : -1;
  if ((!query && (i < 0 || i === j || (to && j < 0))) || !validFeed(net, now))
    return [];
  const today = Math.floor((now + offset) / day) * day - offset;
  const output: Departure[] = [];
  const updates = new Map<string, Update>();
  if (changes?.version === net.version && fresh(changes.time, now)) {
    for (const u of changes.rows)
      if (fresh(u.asof, now))
        updates.set(u.id + "_" + u.day + "_" + u.sequence, u);
  }
  const days = [-1, 0, 1]
    .map((d) => ({ midnight: today + d * day, key: istDate(today + d * day) }))
    .filter((d) => d.key >= net.start && d.key <= net.end);
  for (const [id, number, type, calls] of net.trips) {
    if (
      query &&
      !number.toUpperCase().includes(query) &&
      !id.toUpperCase().includes(query)
    )
      continue;
    for (let k = 0; k < calls.length - 3; k += 3) {
      if (
        query ? k !== 0 || calls[k + 1] < 0 : calls[k] !== i || calls[k + 1] < 0
      )
        continue;
      let dest = calls.length - 3;
      if (!query && j !== -1) {
        dest = k + 3;
        while (dest < calls.length && calls[dest] !== j) dest += 3;
        if (dest >= calls.length) continue;
      }
      const seq = calls[k + 2];
      for (const { midnight, key } of days) {
        const at = midnight + calls[k + 1] * 60000;
        const u = updates.get(id + "_" + key + "_" + seq);
        if (u?.skip) continue;
        const eta = u && u.eta > 0 ? u.eta : undefined;
        const when = eta ?? at;
        if (when < now || when >= now + day) continue;
        output.push({
          id,
          number,
          type,
          day: key,
          at,
          eta,
          asof: eta ? u?.asof : undefined,
          seq,
          origin: net.stops[calls[k]][1],
          fromId: net.stops[calls[k]][0],
          toId: net.stops[calls[dest]][0],
          endSeq: calls[dest + 2],
          dest: net.stops[calls[dest]][1],
          end: net.stops[calls.at(-3)!][1],
          arrival:
            calls[dest + 1] >= calls[k + 1]
              ? midnight + calls[dest + 1] * 60000
              : 0,
        });
      }
    }
  }
  return output
    .sort(
      (a, b) =>
        (query
          ? Number(
              b.number.toUpperCase() === query || b.id.toUpperCase() === query,
            ) -
            Number(
              a.number.toUpperCase() === query || a.id.toUpperCase() === query,
            )
          : 0) || (a.eta ?? a.at) - (b.eta ?? b.at),
    )
    .slice(0, limit);
}
const aliases: Record<string, string> = {
  vja: "vijayawada",
  pnbs: "vijayawada",
  gudivada: "gudivada",
  gudiwada: "gudivada",
  gudlavaleru: "gudlavalleru",
  srgec: "gudlavalleru eng col",
  "gudlavalleru college": "gudlavalleru eng col",
  "gudlavalleru engineering college": "gudlavalleru eng col",
  autonagar: "autonagar bus station",
  hyd: "hyderabad mgbs",
  hyderabad: "hyderabad mgbs",
  mgbs: "hyderabad mgbs",
  vizag: "visakhapatnam",
  tirupati: "tirupathi",
  vskp: "visakhapatnam",
  bza: "vijayawada",
  masulipatnam: "machilipatnam",
  bandar: "machilipatnam",
  విజయవాడ: "vijayawada",
  గుడివాడ: "gudivada",
  గుడ్లవల్లేరు: "gudlavalleru",
  గుంటూరు: "guntur",
  హైదరాబాద్: "hyderabad mgbs",
  మచిలీపట్నం: "machilipatnam",
};
export const clean = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u0c00-\u0c7f]+/g, " ")
    .trim();
export function matches(stops: Stop[], q: string) {
  const raw = clean(q),
    term = aliases[raw] || raw;
  const rank = (s: Stop) =>
    clean(s[1]) === term ? 3 : clean(s[1]).startsWith(term) ? 2 : 1;
  return stops
    .filter((s) => clean(s[1]).includes(term) || s[0] === raw)
    .sort((a, b) => rank(b) - rank(a) || b[4] - a[4])
    .slice(0, 8);
}
export function findPlaces(stops: Stop[], question: string) {
  const q = " " + clean(question) + " ";
  const found: { index: number; stop: Stop; length: number }[] = [];
  const consider = (term: string, s: Stop) => {
    if (
      term.length < 3 ||
      [
        "are",
        "any",
        "bus",
        "and",
        "for",
        "how",
        "the",
        "from",
        "next",
        "more",
        "now",
        "today",
      ].includes(term)
    )
      return;
    const index = q.indexOf(" " + term + " ");
    if (index !== -1) found.push({ index, stop: s, length: term.length });
  };
  for (const s of stops) consider(clean(s[1]), s);
  for (const [term, name] of Object.entries(aliases))
    if (q.includes(" " + term + " ")) {
      const s = matches(stops, name)[0];
      if (s) consider(term, s);
    }
  const ordered = found.sort(
    (a, b) => a.index - b.index || b.length - a.length || b.stop[4] - a.stop[4],
  );
  const results: typeof found = [];
  for (const m of ordered)
    if (
      !results.length ||
      m.index > results.at(-1)!.index + results.at(-1)!.length
    )
      results.push(m);
  return results;
}
export async function updates(id: string): Promise<Changes | undefined> {
  if (offline) return;
  try {
    const r = await fetch("/api/updates?stop=" + encodeURIComponent(id), {
      signal: AbortSignal.timeout(10500),
    });
    if (r.ok) return (await r.json()) as Changes;
  } catch {}
}
