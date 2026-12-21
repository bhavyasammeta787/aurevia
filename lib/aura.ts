import {
  clean,
  findPlaces,
  istTime,
  istDate,
  loadNetwork,
  lookup,
  updates,
  validFeed,
} from "./buses.ts";
import { flow, coord, pc, stations, modelTitle, LIMIT } from "./twin.ts";
import type { Sensor, Method } from "./twin.ts";
export type Context = {
  s: Sensor;
  index: number;
  selected?: boolean;
  service?: string;
  stops?: typeof stations;
  search?: { from: string; to: string; number: string };
  mode: string;
  method: Method;
  next?: {
    count: number;
    on: number;
    off: number;
    name: string;
    waiting: number;
  };
};
import type { PassKey } from "./booking.ts";
export type Answer = {
  service?: PassKey | "ticket";
  text: string;
  link?: [string, string];
  label?: string;
};
// Nearest-example intent classification in a TF-IDF feature space.
// Numerical answers and timetable rows are always computed by the application.
const groups = {
  occupancy: [
    "passenger count",
    "how full is the bus",
    "how many passengers onboard",
    "empty seats left available",
    "crowded capacity people riders",
    "how many are on board",
    "seats remaining",
    "enthamandi passengers unnaru",
    "entha mandi ekkaru",
    "occupancy",
    "how many can board",
  ],
  forecast: [
    "predict the next station",
    "forecast next stop occupancy",
    "board and alight prediction",
    "how many will get on at the next stop",
    "next station load",
    "estimate boardings",
    "forecast",
    "next stop lo entha mandi",
  ],
  method: [
    "explain the model",
    "how do predictions work",
    "how is the forecast calculated",
    "historical average",
    "machine learning knn",
    "what is the difference between ai and statistics",
    "edit history",
    "prediction formula",
  ],
  location: [
    "gps location",
    "where are we",
    "where is my bus",
    "what is the next stop",
    "current station",
    "route",
    "coordinates",
    "ekkada undhi",
  ],
  sensors: [
    "show all sensors",
    "temperature and humidity",
    "how hot is the cabin",
    "climate status",
    "temp",
    "environment",
    "sensor readings",
  ],

  blynk: [
    "blynk integration",
    "connect hardware",
    "esp32 s3 cam",
    "is this live data",
    "camera",
    "is this simulated",
  ],
  summary: [
    "overview",
    "trip summary",
    "summarize the trip",
    "status report",
    "show me the dashboard",
    "what can you tell me",
    "brief me",
  ],
  greeting: [
    "hello",
    "hi",
    "hey aura",
    "namaste",
    "help",
    "what can you do",
    "thanks",
    "thank you",
  ],
};
const terms = (s: string) => [
  ...new Set(
    clean(s)
      .split(" ")
      .filter(
        (w) =>
          w &&
          ![
            "a",
            "is",
            "the",
            "what",
            "how",
            "do",
            "to",
            "and",
            "are",
            "my",
            "me",
            "can",
            "you",
            "of",
            "tell",
            "please",
            "at",
            "in",
            "on",
            "it",
            "for",
            "bus",
          ].includes(w),
      ),
  ),
];
const docs = Object.entries(groups).flatMap(([label, examples]) =>
  examples.map((s) => ({ label, ww: terms(s) })),
);
const freq: Record<string, number> = Object.create(null);
docs.forEach(({ ww }) => ww.forEach((w) => (freq[w] = (freq[w] || 0) + 1)));
const mass = (w: string) =>
  Math.log((docs.length + 1) / (1 + (freq[w] || 0))) ** 2;
const size = (ww: string[]) => Math.sqrt(ww.reduce((n, w) => n + mass(w), 0));
export function intent(q: string) {
  const words = terms(q);
  let best = 0.19,
    label = "unknown";
  for (const d of docs) {
    const sim =
      d.ww.reduce((n, w) => n + (words.includes(w) ? mass(w) : 0), 0) /
      (size(words) * size(d.ww));
    if (sim > best) {
      label = d.label;
      best = sim;
    }
  }
  return label;
}
const busWords =
  /\b(?:apsrtc|rtc|next bus(?:es)?|buses|bus timings?|when.*bus|bus from|bus to|departure[s]?|time ?table|bus eppudu|bus schedule|bus route|last bus|first bus)\b|బస్సు/;
export async function busAnswer(
  q: string,
  index: number,
  ctx?: Context,
): Promise<Answer> {
  const label = "APSRTC · Community timetable";
  const fallback = {
    text: "I need a departure stop and destination. Try “Vijayawada to Gudivada” or select exact stops in Bus finder.",
    label,
    link: ["", ""] as [string, string],
  };
  try {
    const net = await loadNetwork(),
      places = findPlaces(net.stops, q),
      now = Date.now();
    const stops = ctx?.stops || stations;
    const here = stops[index];
    if (places.length > 2) return fallback;
    let from = ctx?.selected === false ? ctx?.search?.from || "" : here.id,
      to =
        ctx?.selected === false
          ? ctx.search?.to || ""
          : ctx?.stops
            ? here.id === stops.at(-1)!.id
              ? ""
              : stops.at(-1)!.id
            : here.id === "4701"
              ? "15881"
              : "4701";
    if (places.length >= 2) {
      from = places[0].stop[0];
      to = places[1].stop[0];
      if (/\bto .*\bfrom\b/.test(q)) [from, to] = [to, from];
    } else if (places.length === 1) {
      if (/\bfrom\b|nunchi|నుంచి/.test(q)) {
        from = places[0].stop[0];
        to = "";
      } else to = places[0].stop[0];
      if (
        /\bfrom\b.+\bto\b|\bnunchi\b.+\bki\b/.test(q) ||
        (!/^(next |apsrtc |bus |buses |when |show |to |from |any |are |what |which |is |find |tell |go |travel |i |can |get )/.test(
          q,
        ) &&
          q.includes(" to "))
      )
        return fallback;
    } else if (
      !/^(?:give |can |i |get |tell |about |up |a |find |me |look |out |do |you |show |what are the |when is the |when are the |find |the |any |me |please |upcoming |next |apsrtc |rtc |bus |buses |timings |now |available |eppudu |today |departures |బస్సు )+$/.test(
        q + " ",
      )
    )
      return fallback;
    const link: [string, string] = [from, to];
    if (!from || from === to) return fallback;
    if (/\b(first|last|tomorrow|after|before|yesterday|am|pm)\b|\d/.test(q))
      return {
        label,
        link,
        text: "I can show the next 24 hours starting now. Open Bus finder for upcoming services or check APSRTC for a specific date.",
      };
    if (!validFeed(net, now))
      return {
        label,
        link,
        text: "This timetable has expired or is outside its date range. Please use APSRTC Live Track.",
      };
    const origin = net.stops.find((s) => s[0] === from)![1],
      dest = net.stops.find((s) => s[0] === to)?.[1] || "all destinations";
    const changes = await updates(from);
    const time = Date.now(),
      list = lookup(net, from, to, time, changes, 3);
    const title = origin + " to " + dest + " · " + istTime(time) + " IST";
    const lines = list.map(
      (d) =>
        (istDate(d.eta ?? d.at) !== istDate(time) ? "Tomorrow " : "") +
        (d.eta
          ? "ETA " + istTime(d.eta) + " (scheduled " + istTime(d.at) + ")"
          : istTime(d.at) + " scheduled") +
        " · " +
        (d.number || d.id) +
        " · " +
        d.end,
    );
    return {
      label,
      link,
      text:
        title +
        "\n\n" +
        (list.length
          ? lines.join("\n\n") +
            "\n\n" +
            (list.some((d) => d.eta)
              ? "ETA is a recent estimate at your boarding stop. "
              : "") +
            "Daily schedule. Verify service with APSRTC before travel."
          : "I found no matching direct services in the next 24 hours. Try a nearby stop or verify with APSRTC."),
    };
  } catch {
    return {
      label,
      link: ["", ""],
      text: "The timetable could not load. Please retry or check APSRTC Live Track.",
    };
  }
}
export async function answer(question: string, c: Context): Promise<Answer> {
  const q = clean(question),
    { s, index, mode, method, next } = c;
  const reply = (text: string) => ({
    text,
    label: mode + " · Local assistant",
  });
  if (/\b(pass|passes|buspass|renewal|renew)\b|బస్సు పాస్/.test(q)) {
    const service: PassKey = /renew/.test(q)
      ? "renewal"
      : /pay|buy|purchase/.test(q)
        ? "payment"
        : /student|college|register|apply/.test(q)
          ? "registration"
          : "general";
    return {
      label: "APSRTC · Bus passes",
      service,
      text: "Use the APSRTC portal for registration, pass payment or renewal. For a new college pass, check the Above SSC section. Only enter your details on the official site.",
    };
  }
  if (
    /\b(ticket|tickets|book|booking|reserve|reservation|fare|fares)\b|టికెట్/.test(
      q,
    )
  ) {
    const route = /\bto\b|nunchi|నుంచి/.test(q)
      ? await busAnswer(q, index, c)
      : undefined;
    return {
      service: "ticket",
      label: "APSRTC · Ticket booking",
      link: route?.link?.[0] ? route.link : undefined,
      text:
        "Choose your stops and date, then check the actual fare and availability on APSRTC. The twin cannot reserve a seat. Some local buses may not offer advance booking." +
        (route?.link?.[0] ? "\n\n" + route.text : ""),
    };
  }
  const stops = c.stops ?? stations;
  const here = stops[index].name;
  if (c.selected === false) {
    if (
      (busWords.test(q) || /\bto\b|nunchi|నుంచి/.test(q)) &&
      !/passenger|seat|capacity|occupancy|temperature|humid|board|alight|predict|sensor/.test(
        q,
      )
    )
      return busAnswer(q, index, c);
    return {
      text: "Search by route or bus number and select a departure first. I can then explain that bus’s passenger load, stops and forecasts. Try “Gudivada to Gudlavalleru” for departures.",
      label: "Bus finder",
      link: ["", ""],
    };
  }
  if (c.service && /bus number|service number|which bus|selected bus/.test(q))
    return reply(
      "Selected service " +
        c.service +
        " from " +
        stops[0].name +
        " to " +
        stops.at(-1)!.name +
        ".",
    );

  const occupancy =
    s.people +
    " of " +
    LIMIT +
    " passengers aboard (" +
    pc(s.people) +
    "%). There’s room for " +
    (LIMIT - s.people) +
    " more.";
  const prediction = next
    ? modelTitle(method) +
      " for " +
      next.name +
      " using " +
      (method === "knn"
        ? "the three most similar incoming loads"
        : "seven trip records") +
      " from the demo history. " +
      next.off +
      " alight and " +
      next.on +
      " board, leaving " +
      next.count +
      " on board (" +
      pc(next.count) +
      "%)." +
      (next.waiting ? " Another " + next.waiting + " would need to wait." : "")
    : "This is the final stop. Return to an earlier station to see its next-stop forecast.";
  const climate = s.temp.toFixed(1) + " °C and " + s.hum + "% humidity.";
  if (
    /\b(project|aurevia|digital twin|transit monitoring|overview of this)\b/.test(
      q,
    ) &&
    !busWords.test(q)
  )
    return reply(
      "Aurevia mirrors a 50-passenger bus. The ESP32-S3 Cam supplies a count when linked through Blynk. The twin combines that count with cabin temperature, humidity and GPS. The demo lets you simulate passenger flow and compare two approaches to predicting the next load.",
    );
  if (/\b(what is ai|what does ai|ai work|ai used|how is ai)\b/.test(q))
    return reply(
      "The camera is intended to detect people on the device. The dashboard predicts passenger flow using k-nearest neighbours on editable sample trips. I match common questions locally and use the timetable for bus times.",
    );
  if (
    /\b(next station|next stop|next halt)\b/.test(q) &&
    !/how.*predict|explain|method|formula/.test(q)
  ) {
    if (
      /board|alight|passenger|how many|forecast|predict|load|crowd|occupan|seats|people|entha mandi/.test(
        q,
      ) &&
      !/[0-9]/.test(q)
    )
      return reply(prediction);
    if (!/[0-9]/.test(q))
      return reply(
        next
          ? "After " +
              here +
              ", the next stop is " +
              next.name +
              ". Your selected trip ends at " +
              stops.at(-1)!.name +
              "."
          : here + " is the last stop of your selected trip.",
      );
  }
  if (/\b(esp32|camera|cam)\b/.test(q) && /passenger|count|people/.test(q))
    return reply(occupancy + " Source: " + mode + ".");
  if (
    (busWords.test(q) &&
      !/(passenger|seat|capacity|occupancy|temperature|humid|board|alight|predict|sensor)/.test(
        q,
      )) ||
    (/\b\w+ to \w+\b/.test(q) &&
      !/(how|connect|predict|board|add|edit|want)/.test(q)) ||
    /nunchi|నుంచి|\bgo to\b|\btravel to\b|\bupcoming bus\b/.test(q)
  )
    return busAnswer(q, index, c);
  if (
    /\d/.test(q) &&
    /board|alight|get on|get off|leave|join|exit|enter/.test(q)
  ) {
    const grab = (words: string) => {
      const re = new RegExp(
        "(?:^| )([0-9]+) (?:people |passengers |riders )?(?:" +
          words +
          ")(?: |$)|(?:^| )(?:" +
          words +
          ") ([0-9]+)(?: |$)",
      );
      const m = q.match(re);
      return m ? Number(m[1] || m[2]) : 0;
    };
    const on = grab("board|boards|boarding|get on|join|enter"),
      off = grab("alight|alighting|get off|leave|exit");
    if ((!on && !off) || /[-−]\s*\d|\d[.,]\d/.test(question))
      return reply(
        "Use whole passenger counts. Try “What if 8 board and 3 alight?”",
      );
    try {
      const total = flow(s.people, on, off);
      return reply(
        "If " +
          off +
          " alight and " +
          on +
          " board, " +
          s.people +
          " − " +
          off +
          " + " +
          on +
          " = " +
          total +
          " passengers (" +
          pc(total) +
          "%). " +
          (LIMIT - total) +
          " spaces remain. This scenario does not change the twin.",
      );
    } catch (e) {
      return reply((e as Error).message + " The twin is unchanged.");
    }
  }
  const route =
    (c.service ? "Service " + c.service + " · " : "") +
    "Selected station: " +
    here +
    ". " +
    (next ? "Next stop: " + next.name + ". " : "End of route. ") +
    "GPS: " +
    coord(s) +
    ".";
  if (/explain.*forecast|how.*predict|how.*forecast|method|formula/.test(q))
    return reply(
      prediction +
        " Switch methods on the Predictions page to compare the seven-trip mean with k-nearest neighbours regression.",
    );
  switch (intent(q)) {
    case "occupancy":
      return reply(occupancy);
    case "forecast":
      return reply(prediction);
    case "location":
      return reply(route);
    case "sensors":
      return reply(climate);
    case "blynk":
      return reply(
        "Passenger and sensor source: " +
          mode +
          ". The ESP32-S3 Cam should send an onboard count via Blynk. The Devices page checks the read-only bridge. No camera images are required.",
      );
    case "method":
      return reply(
        "The statistical estimate averages seven trips. The k-nearest neighbours model learns from the editable demo history. It uses the three closest arriving loads for the next station. Both round boarding and alighting separately, then limit occupancy to 0–50.",
      );
    case "summary":
      return reply(route + " " + occupancy + " " + climate + " " + prediction);
    case "greeting":
      return reply(
        "I’m Aura. Ask about your bus, try “What if 5 board?” or give two stops like “Gudivada to Gudlavalleru” for APSRTC times.",
      );
  }
  // Optional local generation only if an on-device model is already installed.
  type PromptModel = {
    availability(): Promise<string>;
    create(options: {
      signal: AbortSignal;
      initialPrompts: Array<{ role: "system"; content: string }>;
    }): Promise<{
      prompt(text: string, options: { signal: AbortSignal }): Promise<string>;
      destroy(): void;
    }>;
  };
  const lm = (globalThis as typeof globalThis & { LanguageModel?: PromptModel })
    .LanguageModel;
  try {
    if (lm && (await lm.availability()) === "available") {
      const signal = AbortSignal.timeout(16000);
      const session = await lm.create({
        signal,
        initialPrompts: [
          {
            role: "system",
            content:
              "Answer only transit twin questions in under 80 words. Never invent schedules, live data or actions. Direct bus queries to Bus finder. Data source: " +
              mode +
              ". " +
              route +
              " " +
              occupancy +
              " " +
              climate +
              " " +
              prediction,
          },
        ],
      });
      try {
        return {
          text: await session.prompt(question, { signal }),
          label: "On-device generative AI · Verify details",
        };
      } finally {
        session.destroy();
      }
    }
  } catch {}
  return reply(
    "I can explain the sensors, forecast passenger loads or look up upcoming buses. Try “Next buses from Gudivada to Machilipatnam” or “Trip summary”.",
  );
}
