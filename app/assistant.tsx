import { dayString } from "../lib/booking";
import { useState, useRef, useEffect, useMemo } from "react";
import {
  Search,
  Ticket,
  RefreshCw,
  ArrowLeftRight,
  Sparkles,
  Send,
  BusFront,
  MapPin,
  AlarmClock,
  RotateCcw,
} from "lucide-react";
import type { Journey, PassKey } from "../lib/booking";
import { routeFor, journeyFor, blankSearch } from "../lib/selection";
import type { Selection, Search as SearchParams } from "../lib/selection";
import { answer } from "../lib/aura";
import type { Context, Answer } from "../lib/aura";
import {
  loadNetwork,
  offline,
  istDate,
  istTime,
  lookup,
  matches,
  updates,
  fresh,
  validFeed,
} from "../lib/buses";
import type { Changes, Network, Stop } from "../lib/buses";
export function Source() {
  return (
    <div className="credit">
      APSRTC Live Track data via{" "}
      <a
        target="_blank"
        rel="noreferrer"
        href="https://github.com/reclaimchennai/apsrtc"
      >
        reclaim.city
      </a>{" "}
      ·{" "}
      <a
        href={
          offline
            ? "https://opendatacommons.org/licenses/odbl/1-0/"
            : "/data/ODbL.txt"
        }
        target="_blank"
        rel="noreferrer"
      >
        ODbL
      </a>
      . Community timetable from 11 Nov 2026, including Neo2308 data. Services
      may vary. Verify on{" "}
      <a
        target="_blank"
        rel="noreferrer"
        href="https://www.apsrtclivetrack.com/"
      >
        APSRTC Live Track
      </a>
      .
    </div>
  );
}
export function Place({
  label,
  stop,
  net,
  choose,
  optional,
}: {
  label: string;
  stop?: Stop;
  net: Network;
  choose: (s?: Stop) => void;
  optional?: boolean;
}) {
  const [q, setQ] = useState<string | null>(null);
  const found = q !== null ? matches(net.stops, q) : [];
  const [dirty, dirtySet] = useState(false);
  function accept(s?: Stop) {
    dirtySet(false);
    choose(s);
    setQ(null);
  }
  return (
    <div
      className="place"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) {
          if (dirty && q !== null) {
            accept(
              q.trim()
                ? (found[0] ?? ["invalid", q.trim(), 0, 0, 0])
                : undefined,
            );
          } else setQ(null);
        }
      }}
    >
      <label>
        {label}
        <span className="field">
          <MapPin />
          <input
            autoComplete="off"
            placeholder={
              optional
                ? "Any destination"
                : label === "To"
                  ? "Search destination"
                  : "Search departure stop"
            }
            value={q ?? stop?.[1] ?? ""}
            aria-invalid={stop?.[0] === "invalid"}
            onFocus={(e) => {
              e.target.select();
              setQ("");
            }}
            onClick={() => {
              if (q === null) setQ("");
            }}
            onChange={(e) => {
              setQ(e.target.value);
              dirtySet(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setQ(null);
                dirtySet(false);
              }
              if (e.key === "Enter" && q?.trim() && found[0]) {
                accept(found[0]);
                setQ(null);
                dirtySet(false);
              }
            }}
          />
        </span>
      </label>
      {q !== null && (
        <div className="options">
          {optional && (
            <button
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                accept();
              }}
            >
              Any destination
            </button>
          )}
          {found.map((s) => (
            <button
              key={s[0]}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                accept(s);
              }}
            >
              <b>{s[1]}</b>
              <small>
                {s[2].toFixed(3)}° N, {s[3].toFixed(3)}° E · Stop {s[0]}
              </small>
            </button>
          ))}
          {!found.length && <p>No stop found. Try a shorter name.</p>}
        </div>
      )}
    </div>
  );
}
export function Finder({
  search,
  submit,
  book,
  selectBus,
}: {
  search?: SearchParams;
  submit: (q?: SearchParams) => void;
  book: (j: Journey) => void;
  selectBus: (s: Selection) => void;
}) {
  const [net, setNet] = useState<Network>();
  const [draft, setDraft] = useState(search ?? blankSearch);
  const [numberMode, toggle] = useState(!!search?.number);
  const [changes, setChanges] = useState<Changes>();
  const [loading, setLoading] = useState(false);
  const [retry, refresh] = useState(0);
  const [failure, fail] = useState(false);
  const [clock, stamp] = useState(0);
  const [error, warn] = useState("");
  const [limit, more] = useState(12);
  const [missing, setMissing] = useState<{ from?: Stop; to?: Stop }>({});
  const from = search?.from || "",
    to = search?.to || "",
    number = search?.number || "";
  const [lastSearch, lastSubmitted] = useState(search);
  if (search !== lastSearch) {
    lastSubmitted(search);
    if (search) {
      setDraft(search);
      toggle(!!search.number);
      more(12);
      warn("");
    }
  }
  useEffect(() => {
    let active = true;
    loadNetwork()
      .then((n) => {
        if (active) setNet(n);
      })
      .catch(() => {
        if (active) fail(true);
      });
    return () => {
      active = false;
    };
  }, [retry]);
  useEffect(() => {
    let active = true;

    const read = () => {
      if (!from || number || offline) return;
      setLoading(true);
      updates(from).then((data) => {
        if (active) {
          setChanges(data);
          setLoading(false);
          stamp(Date.now());
        }
      });
    };
    const first = setTimeout(() => {
      setChanges(undefined);
      setLoading(false);
      stamp(Date.now());
      read();
    }, 0);
    const a = setInterval(read, 90000),
      b = setInterval(() => stamp(Date.now()), 15000);
    return () => {
      active = false;
      clearTimeout(first);
      clearInterval(a);
      clearInterval(b);
    };
  }, [from, number, retry]);
  const list = useMemo(
    () =>
      net && search && clock
        ? lookup(net, from, to, clock, changes, limit + 1, number)
        : [],
    [net, search, clock, changes, limit, number, from, to],
  );
  if (!net || !clock)
    return (
      <section className="card pad block">
        {failure ? (
          <>
            <p>
              {offline
                ? "The bundled timetable could not be read. Update Android System WebView and reopen Aurevia."
                : "Unable to read the local timetable. Open the project using the included launcher in a current browser."}
            </p>
            <button
              className="btn outline"
              onClick={() => {
                fail(false);
                refresh((x) => x + 1);
              }}
            >
              Try again
            </button>
          </>
        ) : (
          <p>Loading the APSRTC timetable…</p>
        )}
      </section>
    );
  const getStop = (id: string) => net.stops.find((s) => s[0] === id);
  function update(patch: Partial<SearchParams>) {
    setDraft({ ...draft, ...patch });
    warn("");
    if (search) submit();
  }
  function run(q: SearchParams) {
    if (numberMode && !q.number.trim()) {
      warn("Enter a bus number.");
      return;
    }
    if (!numberMode && q.to === "invalid") {
      warn("Choose a destination from the suggestions or clear the To field.");
      return;
    }
    if (!numberMode && (!q.from || q.from === "invalid")) {
      warn("Choose a departure stop from the suggestions.");
      return;
    }
    if (!numberMode && q.from === q.to) {
      warn("Choose two different stops.");
      return;
    }
    submit(
      numberMode
        ? { ...blankSearch, number: q.number.trim() }
        : { ...q, number: "" },
    );
  }
  const ok =
    changes && fresh(changes.time, clock) && changes.version === net.version;
  return (
    <>
      <section className="card searchPanel">
        <div className="searchArtwork" aria-hidden="true">
          <svg viewBox="0 0 540 165" fill="none">
            <g stroke="#c79c50" strokeWidth="1.6">
              {[0, 14, 28, 42, 56, 70, 84, 98, 112].map((y, i) => (
                <path
                  key={y}
                  d={
                    "M-20 " +
                    (35 + y) +
                    " H120 Q153 " +
                    (35 + y) +
                    " 177 " +
                    (10 + y) +
                    " L215 " +
                    (-25 + y) +
                    " Q240 " +
                    (-48 + y) +
                    " 276 " +
                    (-48 + y) +
                    " L580 " +
                    (-48 + y)
                  }
                  opacity={i === 6 ? 0.95 : 0.29}
                />
              ))}
              <path
                d="M130 -10 L288 148 Q308 168 350 168 H550"
                strokeWidth="4"
                opacity=".4"
              />
              <path
                d="M212 183 L334 61 Q357 36 391 36 H549"
                strokeWidth="4"
                opacity=".48"
              />
              {[
                [121, 119],
                [219, 59],
                [294, 36],
                [361, 42],
                [490, 36],
                [286, 109],
              ].map(([x, y]) => (
                <circle
                  key={x}
                  cx={x}
                  cy={y}
                  r="6"
                  strokeWidth="3"
                  fill="#fffaf0"
                />
              ))}
            </g>
          </svg>
        </div>
        <div className="finderTabs" role="group" aria-label="Search method">
          <button
            aria-pressed={!numberMode}
            onClick={() => {
              if (numberMode) {
                toggle(false);
                setDraft(blankSearch);
                submit();
                warn("");
              }
            }}
          >
            <MapPin />
            By route
          </button>
          <button
            aria-pressed={numberMode}
            onClick={() => {
              if (!numberMode) {
                toggle(true);
                setDraft(blankSearch);
                submit();
                warn("");
              }
            }}
          >
            <BusFront />
            By bus number
          </button>
        </div>
        <div className="searchLine">
          {numberMode ? (
            <label className="busNumber">
              Bus number or service ID
              <span className="field">
                <BusFront />
                <input
                  maxLength={64}
                  autoComplete="off"
                  value={draft.number}
                  placeholder="For example, 6557"
                  onChange={(e) => update({ number: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") run(draft);
                  }}
                />
              </span>
            </label>
          ) : (
            <div className="places">
              <Place
                label="From"
                stop={
                  draft.from === "invalid" ? missing.from : getStop(draft.from)
                }
                net={net}
                choose={(s) => {
                  setMissing({ ...missing, from: s });
                  update({ from: s?.[0] || "" });
                }}
              />
              <button
                className="square"
                aria-label="Swap stops"
                disabled={
                  !draft.from ||
                  !draft.to ||
                  draft.from === "invalid" ||
                  draft.to === "invalid"
                }
                onClick={() => update({ from: draft.to, to: draft.from })}
              >
                <ArrowLeftRight />
              </button>
              <Place
                label="To"
                optional
                stop={draft.to === "invalid" ? missing.to : getStop(draft.to)}
                net={net}
                choose={(s) => {
                  setMissing({ ...missing, to: s });
                  update({ to: s?.[0] || "" });
                }}
              />
            </div>
          )}
          <button className="btn dark doSearch" onClick={() => run(draft)}>
            <Search />
            Search buses
          </button>
        </div>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        <div className="searchHints">
          <span>
            <AlarmClock />
            Next 24 hours · IST
          </span>
          <span>APSRTC community timetable{offline ? " · Offline" : ""}</span>
        </div>
      </section>
      {!search ? (
        <section className="popular">
          <h3>Quick routes</h3>
          <div className="quickGrid">
            {(
              [
                ["15881", "4701"],
                ["4701", "4711"],
                ["4711", "8301"],
                ["15881", "4851"],
              ] as const
            ).map(([a, b]) => (
              <button
                className="card favRoute"
                key={a + b}
                onClick={() => submit({ from: a, to: b, number: "" })}
                aria-label={getStop(a)?.[1] + " to " + getStop(b)?.[1]}
              >
                <span className="stopPair">
                  <i />
                  {getStop(a)?.[1]}
                </span>
                <span className="stopPair">
                  <i />
                  {getStop(b)?.[1]}
                </span>
                <BusFront />
              </button>
            ))}
          </div>
        </section>
      ) : (
        <section
          aria-label="Bus search results"
          className="card pad finder block"
        >
          <div className="spread wrap">
            <div>
              <h3>
                {number
                  ? "Service matching “" + number + "”"
                  : getStop(from)?.[1] +
                    " to " +
                    (getStop(to)?.[1] || "all destinations")}
              </h3>
              <small aria-live="polite">
                {istTime(clock)} IST ·{" "}
                {loading
                  ? "Checking recent estimates…"
                  : ok
                    ? "Updates checked at " + istTime(changes.time) + " IST"
                    : "Timetable only"}
              </small>
            </div>
            <button
              className="btn outline small"
              disabled={loading}
              onClick={() => refresh((n) => n + 1)}
            >
              <RefreshCw className={loading ? "spin" : ""} />
              Refresh
            </button>
          </div>
          <p className="resultHint">
            Select a bus to open the twin for that service. Onboard data is
            simulated.{" "}
            {number
              ? "Times refer to the service origin."
              : offline
                ? "Scheduled times only. Verify departures with APSRTC before travel."
                : "ETAs appear only for recent updates at your boarding stop."}
          </p>
          <div>
            {!list.length && (
              <div className="blank">
                <Search />
                <p>
                  {!validFeed(net, clock)
                    ? "This timetable is outside its service dates. Verify departures on APSRTC Live Track."
                    : number
                      ? "No matching bus numbers in this timetable. Check the number or search by route."
                      : "No direct trips found. Try a nearby stop or leave the destination open."}
                </p>
              </div>
            )}
            {list.slice(0, limit).map((d) => (
              <div className="departure" key={d.id + d.day + d.seq}>
                <button
                  className="tripMain"
                  onClick={() => selectBus(routeFor(net, d))}
                >
                  <span>
                    <b>{istTime(d.at)}</b>
                    <small>
                      {istDate(d.at) === istDate(clock)
                        ? "Today"
                        : d.at < clock
                          ? "Yesterday"
                          : "Tomorrow"}{" "}
                      · Scheduled
                    </small>
                  </span>
                  <span>
                    <b>
                      {d.number || d.id} · {d.origin} to {d.dest}
                    </b>
                    <small>
                      {d.type && d.type !== "Other" ? d.type : "APSRTC"}
                      {d.arrival
                        ? " · Scheduled arrival " +
                          istTime(d.arrival) +
                          (istDate(d.arrival) !== istDate(d.at)
                            ? " (+1 day)"
                            : "")
                        : ""}
                      {d.end !== d.dest ? " · Continues to " + d.end : ""}
                    </small>
                  </span>
                  {d.eta && (
                    <span className="eta">
                      <b>ETA {istTime(d.eta)}</b>
                      <small>Updated {istTime(d.asof!)}</small>
                    </span>
                  )}
                </button>
                <div className="row resultActions">
                  <button
                    className="btn gold small"
                    onClick={() => selectBus(routeFor(net, d))}
                  >
                    Select bus
                  </button>
                  <button
                    className="btn outline small"
                    onClick={() => book(journeyFor(d))}
                  >
                    <Ticket />
                    Booking
                  </button>
                </div>
              </div>
            ))}
            {list.length > limit && (
              <button
                className="btn outline small"
                onClick={() => more((x) => x + 12)}
              >
                Show more buses
              </button>
            )}
          </div>
        </section>
      )}
      <div className="sourceNote">
        <Source />
      </div>
    </>
  );
}
type ChatLine = Answer & { user?: boolean };
export function Chat({
  ctx,
  book,
  open,
  lines,
  write,
}: {
  ctx: Context;
  book: (j?: Journey, p?: PassKey) => void;
  open: (p: [string, string]) => void;
  lines: ChatLine[];
  write: React.Dispatch<React.SetStateAction<ChatLine[]>>;
}) {
  const [input, set] = useState(""),
    [busy, wait] = useState(false);
  const log = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [lines, busy]);
  async function send(q: string) {
    if (busy || !q.trim()) return;
    wait(true);
    set("");
    write((prev) => [...prev, { text: q, user: true }]);
    try {
      const a = await answer(q, ctx);
      write((prev) => [...prev, a]);
    } catch {
      write((prev) => [
        ...prev,
        { text: "I couldn’t complete that lookup. Please try again." },
      ]);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="chat">
      <div className="spread">
        <small>
          Local assistant · {ctx.selected ? ctx.mode : "Bus finder"}
        </small>
        <button className="textbtn" disabled={busy} onClick={() => write([])}>
          <RotateCcw />
          Clear
        </button>
      </div>
      <div className="thread" ref={log} role="log" aria-live="polite">
        <div className="hello">
          <span>
            <Sparkles />
          </span>
          <h2>Hi, I’m Aura.</h2>
          <p>
            I can find upcoming APSRTC buses, explain a forecast or test a
            passenger scenario.
          </p>
        </div>
        {lines.map((line, i) => (
          <div className={line.user ? "bubble me" : "bubble"} key={i}>
            {line.label && <small>{line.label}</small>}
            {line.text}
            {line.service && (
              <button
                className="btn outline small"
                onClick={() =>
                  book(
                    line.link?.[0] && line.link[1]
                      ? {
                          from: line.link[0],
                          to: line.link[1],
                          date: dayString(Date.now()),
                        }
                      : undefined,
                    line.service === "ticket" ? undefined : line.service,
                  )
                }
              >
                <Ticket />
                {line.service === "ticket"
                  ? "Plan ticket booking"
                  : "Open bus passes"}
              </button>
            )}
            {line.link && (
              <>
                <button
                  className="btn outline small"
                  onClick={() => open(line.link!)}
                >
                  <AlarmClock />
                  Open bus finder
                </button>
                <Source />
              </>
            )}
          </div>
        ))}
        {busy && <div className="bubble">Checking your question…</div>}
      </div>
      <div className="quick row wrap">
        {[
          "Next APSRTC buses",
          "Gudivada to Gudlavalleru",
          ...(ctx.selected
            ? [
                "Trip summary",
                "What if 8 board and 3 alight?",
                "Explain forecast",
              ]
            : ["Vijayawada to Guntur"]),
          "Book a ticket",
          "Buy a bus pass",
        ].map((x) => (
          <button disabled={busy} key={x} onClick={() => send(x)}>
            {x}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <input
          aria-label="Ask Aura"
          placeholder="Ask about a stop or your bus…"
          maxLength={320}
          value={input}
          onChange={(e) => set(e.target.value)}
        />
        <button disabled={busy || !input.trim()} aria-label="Send message">
          <Send />
        </button>
      </form>
      <small>
        Local trip calculations and language matching. No cloud AI key required.
      </small>
    </div>
  );
}
