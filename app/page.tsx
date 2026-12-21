"use client";
import { useEffect, useState, useRef, useEffectEvent } from "react";
import {
  LayoutGrid,
  ChartSpline,
  BusFront,
  Cpu,
  Sparkles,
  Bell,
  Clock3,
  ChevronDown,
  Ticket,
  Check,
  FlaskConical,
  Wifi,
  ShieldCheck,
  CircleHelp,
  RefreshCw,
  Activity,
  Video,
} from "lucide-react";
import {
  sampleHistory,
  validHistory,
  mock,
  stations as demo,
  flow,
  ahead,
} from "../lib/twin";
import type { Sensor, RecordRow, Method } from "../lib/twin";
import type { Answer } from "../lib/aura";
import {
  Vehicle,
  Passengers,
  Telemetry,
  Popup,
  SensorDetail,
  sensorNames,
} from "./widgets";
import { Predictions, History } from "./predictions";
import { Finder, Chat } from "./assistant";
import { Tickets } from "./tickets";
import { dayString } from "../lib/booking";
import type { Journey, PassKey } from "../lib/booking";
import { journeyFor } from "../lib/selection";
import type { Selection, Search } from "../lib/selection";
import { istTime, offline } from "../lib/buses";
const tabs = ["My bus", "Predictions", "Bus finder", "Devices", "Tickets"];
const icons = [LayoutGrid, ChartSpline, BusFront, Cpu, Ticket];
const titles = [
  "Selected bus",
  "Passenger predictions",
  "Find your bus",
  "Device connections",
  "Tickets & passes",
];
const subtitles = [
  "AI Enhanced Smart Transit Monitoring System",
  "Compare passenger flow at each upcoming station.",
  "Search APSRTC services and select a departure to open its digital twin.",
  "Manage the data source for your transit twin.",
  "Plan a journey or manage a pass with APSRTC.",
];

const statusTexts: Record<string, string> = {
  unconfigured: "No Blynk token configured. The twin is running in simulation.",
  offline: "The device is offline. Check device power and Wi-Fi.",
  configuration: "Check the server host and virtual pin mapping.",
  unavailable:
    "No valid snapshot. Check the token, region and five datastreams.",
  "sign-in": "Blynk requires the signed-in owner on the private site.",
  ok: "Blynk connected. The twin now uses device readings.",
  loading: "Checking device connection…",
  idle: "No hardware connected.",
};
const time = (n: number) =>
  new Date(n).toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata" });
export default function Home() {
  const [selected, setSelected] = useState<Selection>();
  const [search, submit] = useState<Search>();
  const stations: import("../lib/twin").Station[] = selected?.stops ?? demo;
  const [tab, setTab] = useState(2),
    [modal, show] = useState(""),
    [index, station] = useState(0);
  const [people, count] = useState(32),
    [tick, step] = useState(0),
    [clock, stamp] = useState(0);
  const [history, store] = useState(() => sampleHistory()),
    [method, choose] = useState<Method>("average");
  const [sensor, select] = useState(0),
    [edit, selectEdit] = useState(3),
    [pair, setPair] = useState<[string, string]>(["", ""]);
  function selectBus(trip: Selection) {
    if (selected?.key !== trip.key || selected.bus.at !== trip.bus.at) {
      requestId.current++;
      setHardware(null);
      setStatus("idle");
      read(0);
      setSelected(trip);
      count(32);
      station(0);
      step(0);
      write([]);
      let seed = sampleHistory(trip.stops.length);
      try {
        const loaded = JSON.parse(localStorage.getItem(trip.key) || "null");
        if (validHistory(loaded, trip.stops.length)) seed = loaded;
      } catch {}
      store(seed);

      say(
        "Selected " +
          (trip.bus.number || trip.bus.id) +
          " · " +
          trip.bus.origin +
          " to " +
          trip.bus.dest,
      );
    }
    setPair([trip.bus.fromId, trip.bus.toId]);
    setTravel(journeyFor(trip.bus));
    setPassType("payment");
    go(0);
  }
  const [travel, setTravel] = useState<Journey>();
  const [passType, setPassType] = useState<PassKey>("payment");
  function book(plan?: Journey, pass: PassKey = "payment") {
    setTravel(plan);
    setPassType(pass);
    go(4);
  }
  function find(pair: [string, string]) {
    setPair(pair);
    submit({ from: pair[0], to: pair[1], number: "" });
    go(2);
  }
  const [lines, write] = useState<(Answer & { user?: boolean })[]>([]);
  const [toast, note] = useState(""),
    toastId = useRef(0);
  const [events, record] = useState<string[]>([
      "Bus finder ready. Select a departure to start.",
    ]),
    [unread, mark] = useState(true);
  const [hardware, setHardware] = useState<Sensor | null>(null),
    [status, setStatus] = useState("idle"),
    [asof, read] = useState(0),
    [pins, setPins] = useState(["V0", "V1", "V2", "V3", "V4"]);
  const live = !!hardware,
    mode = live ? "Blynk readings" : "Simulated data",
    s = hardware ?? mock(index, people, tick, stations);
  const next = ahead(index, s.people, history, method, stations)[0];
  const requestId = useRef(0);
  function say(text: string) {
    note(text);
    window.clearTimeout(toastId.current);
    toastId.current = window.setTimeout(() => note(""), 3300);
    mark(true);
    record((items) => [time(Date.now()) + " · " + text, ...items].slice(0, 30));
  }
  useEffect(() => {
    const initialTime = setTimeout(() => stamp(Date.now()), 0);
    const a = setInterval(() => stamp(Date.now()), 1000),
      b = setInterval(() => step((n) => n + 1), 9500);
    return () => {
      clearTimeout(initialTime);
      clearInterval(a);
      clearInterval(b);
      clearTimeout(toastId.current);
    };
  }, []);
  function go(n: number) {
    setTab(n);
    show("");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
  function move(i: number) {
    if (i < 0 || i >= stations.length || i === index) return;
    station(i);
    say(
      (live ? "Forecast stop selected · " : "At station · ") + stations[i].name,
    );
  }
  function save(h: RecordRow[][]) {
    store(h);
    show("");
    try {
      if (selected) localStorage.setItem(selected.key, JSON.stringify(h));
      say("History saved · Forecasts updated");
    } catch {
      say("Forecasts updated for this session only");
    }
  }
  function editHistory(i: number) {
    selectEdit(i);
    show("history");
  }
  function detail(id: number) {
    select(id);
    show("detail");
  }
  function reset() {
    count(32);

    step(0);
    station(0);
    say("Simulation reset · 32 aboard at " + stations[0].name);
  }
  function simulate() {
    requestId.current++;
    setHardware(null);
    setStatus("idle");
    read(0);
    say("Simulated data enabled");
  }
  async function connect(poll = false) {
    const id = ++requestId.current;
    if (!poll) setStatus("loading");
    let data: {
      status: string;
      data?: Sensor;
      pins?: string[];
      readAt?: number;
    };
    try {
      data = (await (
        await fetch("/api/telemetry", {
          cache: "no-store",
          signal: AbortSignal.timeout(14500),
        })
      ).json()) as typeof data;
    } catch {
      data = { status: "unavailable" };
    }
    if (id !== requestId.current) return;
    setStatus(data.status);
    if (data.status === "ok" && data.data && data.pins && data.readAt) {
      setHardware(data.data);
      read(data.readAt);
      setPins(data.pins.map((p: string) => p.toUpperCase()));
      if (!poll) say("Connected to Blynk");
    } else {
      setHardware(null);
      read(0);
      say(
        poll
          ? "Blynk disconnected · Switched to simulation"
          : statusTexts[data.status],
      );
    }
  }
  const pollReading = useEffectEvent(() => connect(true));
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => pollReading(), 20000);
    return () => clearInterval(id);
  }, [live]);

  const devices = () => go(3);
  const views = {
    stations,
    bus: selected?.bus,
    idx: index,
    move,
    live,
    s,
    detail,
    expand: () => show("expand"),
  };
  const chat = () => show("chat");
  const prediction = {
    stations,
    idx: index,
    people: s.people,
    method,
    setMethod: choose,
    history,
    editor: editHistory,
    move,
  };
  return (
    <>
      <header>
        <div className="shell top">
          <button
            className="brand"
            onClick={() => go(2)}
            aria-label="Aurevia bus finder"
          >
            {/* The same local assets work in the offline Android build. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img alt="" src="./favicon.svg" />
            Aurevia
          </button>
          <nav aria-label="Main navigation">
            {[2, ...(selected ? [0, 1] : []), 4, 3].map((n) => {
              const label = tabs[n];
              const Icon = icons[n];
              return (
                <button
                  key={label}
                  aria-current={tab === n ? "page" : undefined}
                  onClick={() => go(n)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </nav>
          <div className="row utilities">
            <div className="clock">
              <Clock3 />
              {clock ? time(clock) : "--:--:--"} <span>IST</span>
            </div>
            <button
              className="bell"
              aria-label="Activity log"
              onClick={() => {
                mark(false);
                show("log");
              }}
            >
              <Bell />
              {unread && <i />}
            </button>
          </div>
        </div>
      </header>
      <main className="shell">
        <div className="titleRow">
          <div>
            <h1>
              {tab === 0 && selected
                ? "Bus " + (selected.bus.number || selected.bus.id)
                : titles[tab]}
            </h1>
            <p>
              {selected && (tab === 0 || tab === 1)
                ? selected.bus.origin +
                  " to " +
                  selected.bus.dest +
                  " · " +
                  (selected.bus.type && selected.bus.type !== "Other"
                    ? selected.bus.type
                    : "APSRTC") +
                  " · " +
                  dayString(selected.bus.at) +
                  " · " +
                  istTime(selected.bus.at) +
                  " IST scheduled"
                : subtitles[tab]}
            </p>
          </div>
          <div className="row actions">
            {tab !== 2 && tab !== 4 && (
              <button
                className={"status " + (live ? "live" : "")}
                onClick={() => show("source")}
              >
                <i />
                {mode}
                <ChevronDown size={15} />
              </button>
            )}
            <button className="btn gold" onClick={chat}>
              <Sparkles />
              Ask Aura
            </button>
          </div>
        </div>
        {selected && (tab === 0 || tab === 1) && (
          <div className="journeyStrip">
            <button className="btn outline small" onClick={() => go(2)}>
              <BusFront />
              Change bus
            </button>
            <label>
              Stop {index + 1} of {stations.length}
              <select
                aria-label="Current station"
                value={index}
                onChange={(e) => move(+e.target.value)}
              >
                {stations.map((s, i) => (
                  <option key={i} value={i}>
                    {s.name}
                    {s.at ? " · " + istTime(s.at) + " scheduled" : ""}
                  </option>
                ))}
              </select>
            </label>
            <button
              className="btn outline small"
              onClick={() => book(journeyFor(selected.bus))}
            >
              <Ticket />
              Booking
            </button>
          </div>
        )}
        {tab === 0 && selected && (
          <>
            <div className="dashboard">
              <Vehicle {...views} />
              <Passengers
                key={selected.key + ":" + index + ":" + live}
                s={s}
                live={live}
                devices={devices}
                reset={reset}
                apply={(on, off) => {
                  const n = flow(people, on, off);
                  count(n);
                  say(
                    off + " off · " + on + " on · " + n + " passengers aboard",
                  );
                }}
              />
            </div>
            <Telemetry
              stations={stations}
              s={s}
              live={live}
              idx={index}
              tick={tick}
              detail={detail}
            />
            <Predictions {...prediction} full={false} />
          </>
        )}
        {tab === 1 && selected && <Predictions {...prediction} full />}
        {tab === 2 && (
          <Finder
            search={search}
            submit={(q) => {
              submit(q);
              if (q) setPair([q.from, q.to]);
            }}
            book={book}
            selectBus={selectBus}
          />
        )}
        {tab === 4 && (
          <Tickets
            key={JSON.stringify([travel, passType])}
            plan={
              travel ?? { from: pair[0], to: pair[1], date: dayString(clock) }
            }
            initial={passType}
            find={find}
            now={clock}
          />
        )}
        {tab === 3 && (
          <>
            <div className="duo devices">
              <section className="card pad block">
                <div className="spread">
                  <h3 className="withIcon">
                    <Wifi />
                    Blynk bridge
                  </h3>
                  <span className="tag">
                    {live ? "Connected" : "Simulation"}
                  </span>
                </div>
                {offline ? (
                  <p>
                    This Android demo runs offline. Connect your ESP32-S3 Cam
                    using the private Blynk bridge in the desktop version. The
                    app stores no device credentials.
                  </p>
                ) : (
                  <p>{statusTexts[status]}</p>
                )}
                {live && (
                  <p>
                    Last read at {time(asof)} IST. The server checks
                    connectivity every 20 seconds and reads stored values.
                    Individual sensor timestamps are unavailable. The station
                    selector remains manual.
                  </p>
                )}
                {!offline && (
                  <div className="row wrap">
                    <button
                      className="btn dark"
                      disabled={status === "loading"}
                      onClick={() => connect()}
                    >
                      <RefreshCw />
                      {live ? "Refresh device" : "Check Blynk"}
                    </button>
                    {live && (
                      <button className="btn outline" onClick={simulate}>
                        Use simulation
                      </button>
                    )}
                  </div>
                )}
                <div className="notice">
                  <ShieldCheck />
                  <p>
                    Read-only access. Set BLYNK_TOKEN as a server secret and
                    BLYNK_HOST to your regional Blynk host. Use BLYNK_PINS for a
                    different mapping. Never paste a token into the dashboard or
                    chat.
                  </p>
                </div>
              </section>
              <section className="card pad">
                <h3 className="withIcon">
                  <Cpu />
                  Virtual pins
                </h3>
                <p className="intro">
                  {live ? "Active" : "Default"} ESP32-S3 Cam and sensor mapping
                </p>
                {[
                  "Passengers onboard · 0–50",
                  "Temperature · °C",
                  "Relative humidity · %",
                  "Latitude · decimal degrees",
                  "Longitude · decimal degrees",
                ].map((label, i) => (
                  <div className="mapping spread" key={label}>
                    {label}
                    <b>{pins[i]}</b>
                  </div>
                ))}
              </section>
            </div>
            <div className="duo">
              <section className="card pad block">
                <h3 className="withIcon">
                  <Video /> ESP32-S3 Cam
                </h3>
                <p>
                  The dashboard reads the aggregate onboard count from the
                  camera processor. It receives no passenger images. Seat
                  positions in Cabin view are illustrative.
                </p>
                <button
                  className="textbtn"
                  onClick={() => (selected ? detail(4) : go(2))}
                >
                  {selected ? "View passenger count" : "Find a bus"}
                </button>
              </section>
              <section className="card pad block">
                <h3 className="withIcon">
                  <Sparkles />
                  Aura assistant
                </h3>
                <p>
                  Local language matching and trip calculations answer common
                  questions. If your browser already has a compatible on-device
                  language model, Aura can use it for additional explanations.
                  Bus times always come from timetable data.
                </p>
                <button className="textbtn" onClick={chat}>
                  Ask Aura
                </button>
              </section>
            </div>
          </>
        )}
        <footer>
          <span>Aurevia · Smart Transit</span>
          <button onClick={() => show("about")} className="textbtn">
            <CircleHelp />
            About this twin
          </button>
        </footer>
      </main>
      {modal && (
        <Popup
          key={modal}
          title={
            (
              {
                chat: "Ask Aura",
                history: "Edit station history",
                expand: "Vehicle twin",
                log: "Recent activity",
                detail: sensorNames[sensor],
                source: "Data source",
                about: "About this twin",
              } as Record<string, string>
            )[modal]
          }
          close={() => show("")}
          wide={modal === "expand"}
          drawer={modal === "chat"}
        >
          {modal === "chat" && (
            <Chat
              ctx={{
                s,
                index,
                mode,
                method,
                next,
                stops: stations,
                service: selected?.bus.number || selected?.bus.id,
                selected: !!selected,
                search,
              }}
              book={book}
              lines={lines}
              write={write}
              open={(p) => {
                if (p[0]) find(p);
                else go(2);
              }}
            />
          )}
          {modal === "detail" && (
            <SensorDetail id={sensor} s={s} live={live} devices={devices} />
          )}
          {modal === "expand" && <Vehicle {...views} expanded />}
          {modal === "log" && (
            <div className="block activity">
              {events.map((e, n) => (
                <p key={n}>
                  <Activity />
                  {e}
                </p>
              ))}
            </div>
          )}
          {modal === "history" && (
            <History
              stations={stations}
              start={edit}
              save={save}
              history={history}
            />
          )}
          {modal === "source" && (
            <div className="block">
              <button
                className="sourceOption"
                onClick={() => {
                  if (live) simulate();
                  show("");
                }}
              >
                <FlaskConical />
                <span>
                  <b>Simulated data</b>
                  <small>Explore the route and change passenger counts.</small>
                </span>
                {!live && <Check />}
              </button>
              <button className="sourceOption" onClick={devices}>
                <Wifi />
                <span>
                  <b>Blynk device</b>
                  <small>
                    {offline
                      ? "View the pin mapping for the desktop bridge."
                      : "Check the private sensor bridge and virtual pins."}
                  </small>
                </span>
                {live && <Check />}
              </button>
              <p>
                Forecasts always use the editable demo history. APSRTC
                departures use a separate timetable.
              </p>
            </div>
          )}
          {modal === "about" && (
            <div className="block">
              <h3>AI Enhanced Smart Transit Monitoring System</h3>
              <p>
                Select a service in Bus finder to open a 50-passenger simulation
                along the scheduled stops. Select a station to change its
                location and preview the next forecast. Moving between stops
                preserves the onboard count so you can test boarding and
                alighting separately.
              </p>
              <p>
                Use the three bus markers to inspect the ESP32-S3 Cam count,
                cabin conditions and GPS location. The illustrated cabin and
                trend graphics represent the simulation. They do not identify
                individual people.
              </p>
              <p>
                Predictions use seven editable demo trips per stop. Scheduled
                times come from the community timetable. Passenger counts and
                conditions are simulated unless you explicitly connect your own
                device.
              </p>
              <button className="btn outline" onClick={() => go(2)}>
                Find APSRTC buses
              </button>
            </div>
          )}
        </Popup>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check />
          {toast}
        </div>
      )}
    </>
  );
}
