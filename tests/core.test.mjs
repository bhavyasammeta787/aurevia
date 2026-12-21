import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  ahead,
  flow,
  forecast,
  mock,
  validHistory,
  sampleHistory,
  pc,
} from "../lib/twin.ts";
import {
  lookup,
  istDate,
  istTime,
  findPlaces,
  matches,
  fresh,
} from "../lib/buses.ts";
import { readBlynk, parseSnapshot, pins } from "../lib/blynk.ts";
import { extract } from "../lib/rt.ts";
import { answer } from "../lib/aura.ts";

const h = sampleHistory(),
  ctx = {
    s: mock(2, 32, 0),
    index: 2,
    method: "average",
    mode: "Simulated data",
    next: ahead(2, 32, h, "average")[0],
  };
test("alight before boarding, including at capacity", () => {
  assert.equal(flow(50, 8, 8), 50);
  assert.equal(flow(32, 20, 3), 49);
  assert.equal(flow(32, 0, 32), 0);
  assert.equal(pc(49), 98);
});
test("reject out-of-range and fractional counts", () => {
  for (const args of [
    [30, 21, 0],
    [3, 4, 4],
    [2, -1, 0],
    [2, 2.5, 2],
    [2, 0, NaN],
    [0, 1, 1],
  ])
    assert.throws(() => flow(...args));
});
test("seven-trip estimate and three-neighbour prediction remain distinct", () => {
  assert.equal(validHistory(h), true);
  assert.equal(ctx.next.count, 37);
  assert.equal(ahead(2, 32, h, "knn")[0].count, 39);
  assert.equal(ahead(5, 32, h, "knn").length, 0);
});
test("editing history refits the model and updates the average", () => {
  const edited = sampleHistory();
  edited[3][3].on = 18;
  assert.equal(ahead(2, 32, edited, "knn")[0].count, 41);
  assert.equal(ahead(2, 32, edited, "average")[0].count, 38);
  edited[3][3].off = 40;
  assert.equal(validHistory(edited), false);
});
test("all station loads and predictions are physically bounded", () => {
  for (let load = 0; load <= 50; load++)
    for (const group of h)
      for (const m of ["knn", "average"]) {
        const p = forecast(load, group, m);
        assert.ok(
          p.off <= load &&
            p.count <= 50 &&
            p.count >= 0 &&
            p.on + p.waiting === p.demand,
        );
      }
  assert.ok(forecast(50, h[3], "average").waiting > 0);
});
const response = { v0: "32", v1: 28.5, v2: [58], v3: "16.5", v4: 80.7 };
test("Blynk responses require valid complete sensor packets", () => {
  const s = parseSnapshot(response, pins());
  assert.equal(s.lon, 80.7);
  assert.equal(s.people, 32);
  for (const invalid of [
    { v0: 52 },
    { v1: "" },
    { v2: 101 },
    { v3: 91 },
    { v4: -185 },
    { v3: false },
    { v4: undefined },
  ])
    assert.throws(() => parseSnapshot({ ...response, ...invalid }, pins()));
  assert.throws(() => pins("v0,v0,v2,v3,v4"));
});
test("Blynk does not contact the network without a valid configuration", async () => {
  let calls = 0;
  const req = async () => {
    calls++;
    throw Error();
  };
  assert.equal((await readBlynk({}, req)).status, "unconfigured");
  assert.equal(
    (
      await readBlynk(
        { BLYNK_HOST: "other.example", BLYNK_TOKEN: "sample" },
        req,
      )
    ).status,
    "configuration",
  );
  assert.equal(calls, 0);
});
test("read-only bridge checks connection, rejects redirects and never returns the secret", async () => {
  const options = {
    BLYNK_HOST: "blr1.blynk.cloud",
    BLYNK_TOKEN: "test-only-value",
  };
  const mockFetch = async (url, init) => {
    assert.equal(new URL(url).hostname, "blr1.blynk.cloud");
    assert.equal(init.redirect, "error");
    return Response.json(url.includes("isHardwareConnected") ? true : response);
  };
  const data = await readBlynk(options, mockFetch);
  assert.equal(data.status, "ok");
  assert.ok(!JSON.stringify(data).includes(options.BLYNK_TOKEN));
  assert.equal(
    (await readBlynk(options, async () => Response.json(false))).status,
    "offline",
  );
  assert.equal(
    (
      await readBlynk(options, async () => {
        throw Error(options.BLYNK_TOKEN);
      })
    ).status,
    "unavailable",
  );
});
const net = JSON.parse(
  gunzipSync(
    readFileSync(new URL("../public/data/apsrtc.bin", import.meta.url)),
  ),
);
const now = Date.parse("2026-12-20T10:00:00+05:30");
test("community feed covers direct local services in both directions", () => {
  assert.equal(net.stops.length, 11156);
  for (const [a, b] of [
    ["4701", "4711"],
    ["4711", "4701"],
    ["15881", "4701"],
    ["15881", "4851"],
    ["4711", "8301"],
  ]) {
    const r = lookup(net, a, b, now);
    assert.ok(
      r.length > 0 &&
        r.every(
          (d, i) =>
            d.at >= now && d.at < now + 86400000 && (!i || r[i - 1].at <= d.at),
        ),
    );
  }
  assert.deepEqual(lookup(net, "4701", "4701", now), []);
  assert.deepEqual(lookup(net, "4701", "4711", Date.parse("2030-01-01")), []);
});
test("English, Telugu and short place names resolve to the right stops", () => {
  for (const q of [
    "Are there any buses from Vijayawada to Gudivada?",
    "VJA to Gudiwada",
    "విజయవాడ నుంచి గుడివాడ",
  ])
    assert.deepEqual(
      findPlaces(net.stops, q).map((s) => s.stop[0]),
      ["15881", "4701"],
    );
  assert.equal(matches(net.stops, "srgec")[0][0], "1787560993073");
  assert.equal(matches(net.stops, "HYD")[0][0], "5251");
});
const mini = {
  ...net,
  stops: net.stops.slice(0, 3),
  trips: [["a", "1", "Express", [0, 1410, 1, 1, 1450, 2, 2, 1490, 3]]],
};
const [from, to] = mini.stops.slice(1).map((r) => r[0]);
const midnight = Date.parse("2026-12-21T00:01:00+05:30");
test("after midnight a 24:10 trip uses the previous service date", () => {
  const rows = lookup(mini, from, to, midnight);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].day, "20261220");
  assert.equal(istDate(rows[0].at), "20261221");
  assert.equal(istTime(rows[0].at), "00:10");
  assert.equal(lookup(mini, to, from, midnight).length, 0);
});
test("an ETA requires a matching trip, service day, stop, sequence, version and fresh timestamps", () => {
  const eta = midnight + 720000;
  const c = extract(
    {
      header: { timestamp: midnight / 1000, feedVersion: net.version },
      entity: [
        {
          tripUpdate: {
            timestamp: midnight / 1000,
            trip: { tripId: "a", startDate: "20261220" },
            stopTimeUpdate: [
              { stopId: from, stopSequence: 2, arrival: { time: eta / 1000 } },
            ],
          },
        },
      ],
    },
    from,
  );
  assert.equal(lookup(mini, from, to, midnight, c)[0].eta, eta);
  for (const invalid of [
    { version: "older" },
    { time: midnight - 301000 },
    ...[
      { asof: midnight - 301000 },
      { id: "b" },
      { day: "20261221" },
      { sequence: 3 },
    ].map((invalid) => ({ rows: [{ ...c.rows[0], ...invalid }] })),
  ]) {
    assert.equal(
      lookup(mini, from, to, midnight, { ...c, ...invalid })[0].eta,
      undefined,
    );
  }
  assert.ok(!fresh(midnight + 40000, midnight));
});
test("Aura uses the displayed count and handles forecasts and impossible scenarios", async () => {
  for (const [q, expected] of [
    ["What if 8 board and 3 alight?", /37 passengers/],
    ["What if 21 board?", /Only 18/],
    ["How many seats are free?", /18 more/],
    ["What is the next station?", /Kankipadu/],
    ["How many people will board at next station?", /10 board/],
    ["Explain forecast", /Statistical estimate/],
    ["temperature", /28.4/],
    ["GPS location", /Poranki/],
  ])
    assert.match((await answer(q, ctx)).text, expected);
  assert.equal(ctx.s.people, 32);
});
test("Aura uses the real bundled timetable even with no real-time feed", async () => {
  const prev = globalThis.fetch,
    oldNow = Date.now;
  try {
    Date.now = () => now;
    globalThis.fetch = async (url) =>
      url === "/data/apsrtc.bin"
        ? new Response(readFileSync("public/data/apsrtc.bin"))
        : new Response(null, { status: 503 });
    for (const [q, expected] of [
      ["next apsrtc buses", /Poranki to Gudivada/],
      ["Next buses from Gudivada to Gudlavalleru", /Gudivada to Gudlavalleru/],
      ["గుడివాడ నుంచి గుడ్లవల్లేరు", /Gudivada to Gudlavalleru/],
      ["VJA to Guntur", /Vijayawada to Guntur/],
    ]) {
      const res = await answer(q, ctx);
      assert.match(res.text, expected);
      assert.match(res.text, /scheduled/);
      assert.doesNotMatch(res.text, /ETA/);
    }
  } finally {
    globalThis.fetch = prev;
    Date.now = oldNow;
  }
});
import { bookingURL, dayString, options, tripError } from "../lib/booking.ts";
test("ticket planning validates India dates and stops", () => {
  const plan = { from: "4701", to: "4711", date: "2026-12-20" };
  assert.equal(tripError(plan, now), "");
  assert.notEqual(tripError(plan, midnight), "");
  assert.notEqual(tripError({ ...plan, to: plan.from }, now), "");
  assert.notEqual(tripError({ ...plan, date: "2027-02-30" }, now), "");
  assert.equal(dayString(midnight), "2026-12-21");
});
test("chat booking options use only APSRTC checkout pages", async () => {
  assert.equal((await answer("ticket booking", ctx)).service, "ticket");
  assert.equal((await answer("buy bus pass", ctx)).service, "payment");
  assert.equal(
    (await answer("apply for a student pass", ctx)).service,
    "registration",
  );
  assert.equal((await answer("renew bus pass", ctx)).service, "renewal");
  assert.equal(new URL(bookingURL).origin, "https://www.apsrtconline.in");
  for (const opt of Object.values(options))
    assert.equal(
      new URL(opt.url).origin,
      "https://buspassonline.apsrtconline.in",
    );
});

import { routeFor, journeyFor, trackWindow } from "../lib/selection.ts";
import { handle } from "../start.mjs";
test("search results drive the twin, GPS and stop-by-stop forecasts", () => {
  const keys = new Set();
  for (const [a, b] of [
    ["4701", "4711"],
    ["4711", "4701"],
    ["15881", "4701"],
    ["15881", "4851"],
    ["4711", "8301"],
  ]) {
    for (const bus of lookup(net, a, b, now)) {
      const sel = routeFor(net, bus),
        route = sel.stops;
      assert.equal(route[0].id, a);
      assert.equal(route.at(-1).id, b);
      assert.equal(route[0].at, bus.at);
      if (bus.arrival) assert.equal(route.at(-1).at, bus.arrival);
      assert.ok(!keys.has(sel.key));
      keys.add(sel.key);
      const hist = sampleHistory(route.length);
      assert.ok(validHistory(hist, route.length));
      for (const [i, stop] of route.entries()) {
        const cam = mock(i, 32, 0, route);
        assert.deepEqual(
          [cam.lat, cam.lon],
          net.stops.find((s) => s[0] === stop.id).slice(2, 4),
        );
        assert.ok(Number.isFinite(cam.temp) && Number.isFinite(cam.hum));
        for (const method of ["knn", "average"]) {
          const preds = ahead(i, 32, hist, method, route);
          assert.deepEqual(
            preds.map((r) => r.id),
            route.slice(i + 1).map((s) => s.id),
          );
          assert.ok(preds.every((s) => s.count <= 50 && s.count >= 0));
        }
      }
    }
  }
});
test("bus number and service ID select the same full trip, including overnight stops", () => {
  const [a] = lookup(net, "", "", now, undefined, 6, "6557");
  assert.equal(a.number, "6557");
  const [b] = lookup(net, "", "", now, undefined, 6, a.id.toLowerCase());
  assert.deepEqual(a, b);
  const { stops } = routeFor(net, a);
  assert.equal(stops.length, 15);
  assert.equal(stops[0].name, "Nandyal");
  assert.equal(stops.at(-1).name, "Bng Majestic");
  assert.equal(istDate(stops.at(-1).at), "20261221");
  assert.equal(
    lookup(net, "", "", now, undefined, 6, "nosuchservice").length,
    0,
  );
  assert.throws(() => routeFor(net, { ...a, toId: "999" }));
});
test("booking carries the boarding date, even after midnight", () => {
  const [bus] = lookup(mini, from, to, midnight);
  const j = journeyFor(bus);
  assert.deepEqual(j, {
    from,
    to,
    date: "2026-12-21",
    service: "1 · 00:10 IST",
  });
  assert.equal(routeFor(mini, bus).stops.at(-1).at, bus.arrival);
});
test("long and short routes always show current stop on the track", () => {
  for (const n of [2, 4, 5, 6, 25, 200])
    for (let i = 0; i < n; i++) {
      const { start, size, pos } = trackWindow(n, i);
      assert.equal(start + pos, i);
      assert.ok(
        start >= 0 && start + size <= n && size <= 5 && pos >= 0 && pos < size,
      );
    }
});
test("Aura waits for a selection and answers for the chosen service", async () => {
  const question = "How many seats are free?";
  const none = await answer(question, { ...ctx, selected: false });
  assert.match(none.text, /select a departure first/);
  assert.doesNotMatch(none.text, /32|18 more/);
  const [bus] = lookup(net, "", "", now, undefined, 6, "6557");
  const { stops } = routeFor(net, bus);
  const current = {
    ...ctx,
    selected: true,
    stops,
    index: 0,
    service: bus.number,
    next: ahead(0, 32, sampleHistory(stops.length), "average", stops)[0],
  };
  assert.match(
    (await answer("which bus", current)).text,
    /6557.*Nandyal.*Bng Majestic/,
  );
  assert.ok(
    (await answer("what is the next station?", current)).text.includes(
      stops[1].name,
    ),
  );
});

function localRequest(url, headers = {}, method = "GET") {
  return new Promise((resolve, reject) => {
    const host = "127.0.0.1:" + (process.env.PORT || 5173);
    let status,
      meta = {};
    const res = {
      setHeader(k, v) {
        meta[k] = v;
      },
      writeHead(s, h) {
        status = s;
        Object.assign(meta, h);
      },
      end(bytes) {
        resolve({ status, meta, bytes });
      },
    };
    handle({ url, method, headers: { host, ...headers } }, res, {}).catch(
      reject,
    );
  });
}
test("offline launcher serves the bundled website, data, fonts and vehicle", async () => {
  for (const file of [
    "/",
    "/client.js",
    "/globals.css",
    "/aurevia.png",
    "/data/apsrtc.bin",
    "/favicon.svg",
    "/data/ODbL.txt",
    "/fonts/DMSans400.ttf",
    "/fonts/Newsreader500.ttf",
  ]) {
    const r = await localRequest(file);
    assert.equal(r.status, 200, file);
    assert.ok(r.bytes.length > 0);
    assert.ok(r.meta["Content-Type"]);
  }
  assert.match(String((await localRequest("/")).bytes), /client\.js/);
  assert.match(
    String((await localRequest("/client.js")).bytes),
    /Find your bus/,
  );
});
test("local launcher keeps secrets and backend files private and rejects cross-site API calls", async () => {
  for (const file of [
    "/.env.local",
    "/package.json",
    "/../.env.local",
    "/local/backend.mjs",
    "/start.mjs",
    "/lib/blynk.ts",
  ])
    assert.equal((await localRequest(file)).status, 404);
  assert.equal(
    (await localRequest("/api/telemetry", { "sec-fetch-site": "cross-site" }))
      .status,
    403,
  );
  assert.equal(
    (await localRequest("/api/telemetry", { host: "bad.example" })).status,
    403,
  );
  assert.equal(
    (await localRequest("/api/telemetry", { origin: "https://bad.example" }))
      .status,
    403,
  );
  assert.equal((await localRequest("/api/telemetry", {}, "POST")).status, 405);
  assert.equal(
    JSON.parse((await localRequest("/api/telemetry")).bytes).status,
    "unconfigured",
  );
  assert.equal((await localRequest("/api/updates?stop=invalid")).status, 400);
});
