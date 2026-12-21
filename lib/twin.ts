export const LIMIT = 50;
export const stations = [
  {
    name: "Vijayawada",
    id: "15881",
    lat: 16.50889,
    lon: 80.6166,
    temp: 27.2,
    hum: 61,
  },
  {
    name: "Autonagar",
    id: "1021",
    lat: 16.49056,
    lon: 80.67109,
    temp: 27.8,
    hum: 59,
  },
  {
    name: "Poranki",
    id: "12031",
    lat: 16.4761,
    lon: 80.70681,
    temp: 28.4,
    hum: 58,
  },
  {
    name: "Kankipadu",
    id: "6641",
    lat: 16.43381,
    lon: 80.76796,
    temp: 28.9,
    hum: 56,
  },
  {
    name: "Manikonda",
    id: "8861",
    lat: 16.45286,
    lon: 80.83353,
    temp: 28.6,
    hum: 57,
  },
  {
    name: "Gudivada",
    id: "4701",
    lat: 16.43128,
    lon: 80.99727,
    temp: 28.1,
    hum: 60,
  },
];
export type Station = (typeof stations)[number] & { at?: number };
export type Sensor = {
  people: number;
  temp: number;
  hum: number;
  lat: number;
  lon: number;
};
export type RecordRow = { load: number; on: number; off: number };
export type Method = "average" | "knn";
export const isCount = (x: number) =>
  Number.isInteger(x) && x >= 0 && x <= LIMIT;
export const validRow = (r: RecordRow) =>
  !!r &&
  [r.on, r.off, r.load].every(isCount) &&
  r.off <= r.load &&
  r.on + r.load - r.off <= LIMIT;
export const validHistory = (rows: RecordRow[][], length = stations.length) =>
  Array.isArray(rows) &&
  rows.length === length &&
  rows.every(
    (group) =>
      Array.isArray(group) && group.length === 7 && group.every(validRow),
  );
export function sampleHistory(length = stations.length): RecordRow[][] {
  const initial = [
    [
      [0, 17, 0],
      [0, 20, 0],
      [0, 24, 0],
      [0, 19, 0],
      [0, 22, 0],
      [0, 17, 0],
      [0, 14, 0],
    ],
    [
      [14, 12, 1],
      [24, 10, 3],
      [29, 14, 3],
      [33, 11, 5],
      [22, 9, 1],
      [26, 9, 2],
      [35, 14, 6],
    ],
    [
      [22, 8, 2],
      [26, 11, 4],
      [29, 10, 7],
      [34, 8, 7],
      [37, 9, 6],
      [38, 7, 5],
      [43, 8, 8],
    ],
    [
      [20, 6, 2],
      [24, 9, 4],
      [30, 13, 5],
      [32, 12, 4],
      [35, 11, 6],
      [39, 9, 6],
      [44, 10, 8],
    ],
    [
      [18, 4, 5],
      [26, 3, 7],
      [31, 6, 5],
      [33, 5, 7],
      [38, 4, 10],
      [40, 6, 9],
      [45, 7, 13],
    ],
    [
      [22, 0, 22],
      [24, 0, 24],
      [26, 0, 26],
      [31, 0, 31],
      [35, 0, 35],
      [37, 0, 37],
      [41, 0, 41],
    ],
  ];
  const groups = Array.from(
    { length },
    (_, i) => initial[i === 0 ? 0 : i === length - 1 ? 5 : 1 + ((i - 1) % 4)],
  );
  return groups.map((group) =>
    group.map(([load, on, off]) => ({ load, on, off })),
  );
}
export function flow(people: number, on: number, off: number) {
  if (![people, on, off].every(isCount))
    throw Error("Use whole numbers from 0 to 50.");
  if (off > people) throw Error("Only " + people + " passengers can alight.");
  const result = people - off + on;
  if (result > LIMIT)
    throw Error(
      "Only " +
        (LIMIT - people + off) +
        " passengers can board after alighting.",
    );
  return result;
}
export function forecast(people: number, rows: RecordRow[], method: Method) {
  // k-nearest neighbours regression on the number arriving at this station.
  const samples =
    method === "average"
      ? rows
      : [...rows]
          .sort((a, b) => Math.abs(a.load - people) - Math.abs(b.load - people))
          .slice(0, 3);
  const avg = (key: "on" | "off") =>
    Math.round(samples.reduce((n, s) => n + s[key], 0) / samples.length);
  const off = Math.min(people, avg("off")),
    demand = avg("on");
  const on = Math.min(demand, LIMIT - people + off);
  return {
    on,
    off,
    demand,
    waiting: demand - on,
    count: flow(people, on, off),
    samples,
  };
}
export function ahead(
  index: number,
  people: number,
  history: RecordRow[][],
  method: Method,
  route: Station[] = stations,
) {
  return route.slice(index + 1).map((s, i) => {
    const pred = forecast(people, history[index + 1 + i], method);
    const arriving = people;
    people = pred.count;
    return { ...s, ...pred, arriving };
  });
}
export const modelTitle = (m: Method) =>
  m === "average" ? "Statistical estimate" : "ML prediction";
export const pc = (n: number) => Math.round((100 * n) / LIMIT);
export const coord = (s: Sensor) =>
  Math.abs(s.lat).toFixed(4) +
  "°" +
  (s.lat < 0 ? "S" : "N") +
  "  " +
  Math.abs(s.lon).toFixed(4) +
  "°" +
  (s.lon < 0 ? "W" : "E");
export function mock(
  index: number,
  people: number,
  tick: number,
  route: Station[] = stations,
): Sensor {
  const { temp, hum, lat, lon } = route[index];
  return {
    people,
    temp: +(temp + Math.sin(tick * 0.72) * 0.35).toFixed(1),
    hum: Math.round(hum + Math.sin(tick * 0.93) * 2),
    lat,
    lon,
  };
}
