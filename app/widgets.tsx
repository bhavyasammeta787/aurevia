import { useEffect, useRef, useState } from "react";
import {
  BusFront,
  Check,
  ChevronLeft,
  ChevronRight,
  Expand,
  X,
  UsersRound,
  Plus,
  Minus,
  RotateCcw,
  MapPin,
  Video,
  Thermometer,
  Droplets,
  Armchair,
  Cpu,
  ScanLine,
  Waypoints,
  UserRoundPlus,
  UserRoundMinus,
  Play,
  LocateFixed,
} from "lucide-react";
import type { Station } from "../lib/twin";
import { trackWindow } from "../lib/selection";
import type { Departure } from "../lib/buses";
import { pc, coord, LIMIT, flow } from "../lib/twin";
import type { Sensor } from "../lib/twin";

export function Popup({
  title,
  close,
  children,
  wide = false,
  drawer = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  wide?: boolean;
  drawer?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = "";
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={close}
      className={drawer ? "drawer" : wide ? "wide" : ""}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dialogBody">
        <div className="spread dialogHead">
          <h2>{title}</h2>
          <button className="square" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function Track({
  stations,
  idx,
  move,
  locked = false,
}: {
  stations: Station[];
  idx: number;
  move: (i: number) => void;
  locked?: boolean;
}) {
  const { start, size, pos } = trackWindow(stations.length, idx);
  return (
    <div className="trackArea">
      <button
        className="square step"
        aria-label="Previous station"
        disabled={locked || idx === 0}
        onClick={() => move(idx - 1)}
      >
        <ChevronLeft />
      </button>
      <div
        className="track"
        style={
          {
            "--progress": (pos / (size - 1)) * 100 + "%",
            "--inset": 50 / size + "%",
          } as React.CSSProperties
        }
      >
        {stations.slice(start, start + size).map((st, j) => {
          const i = start + j;
          return (
            <button
              key={i}
              onClick={() => move(i)}
              disabled={locked}
              className={idx === i ? "current" : i < idx ? "past" : ""}
              aria-current={idx === i ? "step" : undefined}
              aria-label={st.name}
              title={"Select " + st.name}
            >
              <i>
                {i < idx ? (
                  <Check size={11} strokeWidth={3} />
                ) : i === idx ? (
                  <BusFront size={17} />
                ) : null}
              </i>
              <span>{st.name}</span>
            </button>
          );
        })}
      </div>
      <button
        className="square step"
        aria-label="Next station"
        disabled={locked || idx === stations.length - 1}
        onClick={() => move(idx + 1)}
      >
        <ChevronRight />
      </button>
    </div>
  );
}
function Cabin({ people }: { people: number }) {
  return (
    <div className="cabin">
      <div
        className="cabOutline"
        role="img"
        aria-label={people + " out of 50 illustrated spaces occupied"}
      >
        <div className="windshield">
          <ScanLine size={22} />
        </div>
        {Array.from({ length: 50 }, (_, i) => (
          <i key={i} className={(i * 17) % 50 < people ? "filled" : ""} />
        ))}
      </div>
      <div className="legend">
        <span>
          <i />
          {people} occupied
        </span>
        <span>
          <i />
          {LIMIT - people} available
        </span>
        <span>Illustrative layout</span>
      </div>
    </div>
  );
}
export function Vehicle({
  stations,
  bus,
  s,
  idx,
  move,
  detail,
  expanded = false,
  expand,
  live,
}: {
  s: Sensor;
  stations: Station[];
  idx: number;
  move: (i: number) => void;
  detail: (num: number) => void;
  bus?: Departure;
  expanded?: boolean;
  expand: () => void;
  live: boolean;
}) {
  const [cabin, setCabin] = useState(false);
  const [pin, setPin] = useState(-1);
  return (
    <section className={"card vehicle " + (expanded ? "big" : "")}>
      <div className="scene">
        <div className="spread vehicleHeading">
          <div className="busTitle">
            <div className="busIcon">
              <BusFront size={22} />
            </div>
            <div>
              <h3>
                {bus?.number || bus?.id} <span className="sep">/</span>{" "}
                {bus?.origin} – {bus?.dest}
              </h3>
              <span className="stationText">
                <span className="greenDot" />
                {live ? "Selected stop" : "At station"} · {stations[idx].name}
              </span>
            </div>
          </div>
          <div className="row">
            <button
              className="glass small"
              onClick={() => {
                setPin(-1);
                setCabin(!cabin);
              }}
            >
              {cabin ? <BusFront /> : <Armchair />}
              <span>{cabin ? "Exterior" : "Cabin view"}</span>
              <span className="sr">{cabin ? "Show bus" : "Seat layout"}</span>
            </button>
            {!expanded && (
              <button
                aria-label="Expand vehicle"
                onClick={expand}
                className="glass square"
              >
                <Expand />
              </button>
            )}
          </div>
        </div>
        {cabin ? (
          <Cabin people={s.people} />
        ) : (
          <div className="render" key={idx}>
            {/* The pre-rendered vehicle also ships as an offline Android asset. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="Ivory and gold city bus with interactive sensor markers"
              src="./aurevia.png"
              fetchPriority="high"
            />
            {[
              {
                x: 23,
                y: 35,
                title: "ESP32-S3 Cam",
                value: s.people + " passengers",
                icon: Video,
              },
              {
                x: 53,
                y: 49,
                title: "Cabin climate",
                value: s.temp.toFixed(1) + " °C · " + s.hum + "% RH",
                icon: Thermometer,
              },
              {
                x: 78,
                y: 37,
                title: "GPS location",
                value: live ? coord(s) : stations[idx].name,
                icon: LocateFixed,
              },
            ].map(({ x, y, title, value, icon: Icon }, i) => (
              <div
                className={"pin " + (pin === i ? "open" : "")}
                style={{ left: x + "%", top: y + "%" }}
                key={title}
              >
                <button
                  className="spot"
                  aria-expanded={pin === i}
                  aria-label={title + " · " + value}
                  onClick={() => setPin(pin === i ? -1 : i)}
                >
                  <i />
                </button>
                <button
                  className="popover"
                  onClick={() => {
                    if (expanded) setPin(-1);
                    else detail(i === 0 ? 4 : i === 1 ? 0 : 2);
                  }}
                >
                  <Icon />
                  <span>
                    {title}
                    <b>{value}</b>
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
      <Track stations={stations} idx={idx} move={move} />
    </section>
  );
}
export function Gauge({ people }: { people: number }) {
  const n = 76,
    u = pc(people);
  return (
    <div
      className="gauge"
      role="meter"
      aria-label="Passenger occupancy"
      aria-valuemin={0}
      aria-valuemax={50}
      aria-valuenow={people}
    >
      <svg viewBox="0 0 240 157" aria-hidden="true">
        {Array.from({ length: n }, (_, i) => {
          const angle = -115 + (i * 230) / (n - 1);
          return (
            <line
              key={i}
              x1="120"
              x2="120"
              y1="7"
              y2="26"
              transform={"rotate(" + angle + " 120 117)"}
              stroke={
                i < Math.round((n * u) / 100)
                  ? "hsl(" + (42 - i * 0.14) + " 62% " + (66 - i * 0.35) + "%)"
                  : "#ede8dd"
              }
              strokeWidth={3.5}
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <div className="gaugeText">
        <div>
          <strong>{people}</strong> <span>/ 50</span>
        </div>
        <p>Passengers onboard</p>
        <b>{u}% occupied</b>
      </div>
    </div>
  );
}
function Counter({
  label,
  count,
  limit,
  change,
}: {
  label: string;
  count: string;
  limit: number;
  change: (n: string) => void;
}) {
  return (
    <div className="counter">
      <label htmlFor={label}>
        {label === "Boarding" ? <UserRoundPlus /> : <UserRoundMinus />}
        {label}
      </label>
      <div>
        <button
          type="button"
          aria-label={"Decrease " + label}
          onClick={() => change(String(Math.max(Number(count) - 1, 0)))}
          disabled={!Number(count)}
        >
          <Minus />
        </button>
        <input
          id={label}
          value={count}
          inputMode="numeric"
          onBlur={() => {
            if (!count) change("0");
          }}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            if (/^\d{0,2}$/.test(e.target.value)) change(e.target.value);
          }}
        />
        <button
          type="button"
          aria-label={"Increase " + label}
          disabled={Number(count) >= limit}
          onClick={() => change(String(Number(count) + 1))}
        >
          <Plus />
        </button>
      </div>
    </div>
  );
}
export function Passengers({
  s,
  apply,
  live,
  reset,
  devices,
}: {
  s: Sensor;
  apply: (on: number, off: number) => void;
  live: boolean;
  reset: () => void;
  devices: () => void;
}) {
  const [on, setOn] = useState("0"),
    [off, setOff] = useState("0"),
    [hint, guidance] = useState(false);
  let error = "",
    after = s.people;
  try {
    after = flow(s.people, +on, +off);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <section className="card pax">
      <div className="spread">
        <h3 className="withIcon">
          <UsersRound />
          Passenger load
        </h3>
        <button className="textbtn muted" onClick={devices}>
          <Video /> ESP32-S3 Cam
        </button>
      </div>
      <Gauge people={s.people} />
      {live ? (
        <div className="hardwareBlock">
          <h4>{LIMIT - s.people} spaces available</h4>
          <p>
            Read-only Blynk data. Switch to simulation to change passenger
            counts.
          </p>
          <button className="btn outline" onClick={devices}>
            Data source
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!+on && !+off) {
              guidance(true);
              return;
            }
            guidance(false);
            if (!error) {
              apply(+on, +off);
              setOff("0");
              setOn("0");
            }
          }}
        >
          <div className="spread">
            <h4>Passenger simulation</h4>
            <button
              type="button"
              className="textbtn muted"
              onClick={() => {
                reset();
                guidance(false);
                setOn("0");
                setOff("0");
              }}
            >
              <RotateCcw /> Reset
            </button>
          </div>
          <div className="counterRow">
            <Counter
              label="Boarding"
              count={on}
              limit={Math.max(0, LIMIT - s.people + Math.min(s.people, +off))}
              change={setOn}
            />
            <Counter
              label="Alighting"
              count={off}
              limit={s.people}
              change={setOff}
            />
          </div>
          {hint && !+on && !+off && (
            <small role="status" className="help">
              Use + or enter a passenger count to begin.
            </small>
          )}
          {error && (
            <small role="alert" className="error">
              {error}
            </small>
          )}
          <button type="submit" disabled={!!error} className="btn dark full">
            <Play size={15} fill="currentColor" />
            Apply simulation
            {!error && (+on > 0 || +off > 0) ? " · " + after + " onboard" : ""}
          </button>
        </form>
      )}
    </section>
  );
}
export const sensorNames = [
  "Temperature",
  "Humidity",
  "GPS location",
  "Available capacity",
  "Passenger detection",
];
export const sensorIcons = [
  Thermometer,
  Droplets,
  LocateFixed,
  Armchair,
  Video,
];
export function Spark({ n = 0, tick = 0 }: { n?: number; tick?: number }) {
  const v = [
    [
      8, 12, 10, 18, 19, 15, 19, 25, 18, 20, 18, 25, 34, 25, 27, 24, 17, 24, 29,
      30, 27, 36, 30, 32,
    ],
    [
      14, 18, 17, 22, 29, 24, 16, 18, 17, 21, 19, 29, 32, 26, 28, 21, 20, 25,
      24, 29, 27, 20, 24, 22,
    ],
  ][n];
  const pts = v.map((_, i) => [i * 5, 43 - v[(i + tick) % v.length]]);
  let d = "M" + pts[0].join(" ");
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i],
      p = pts[i - 1];
    d +=
      " C" +
      (x - 2.5) +
      " " +
      p[1] +
      " " +
      (x - 2.5) +
      " " +
      y +
      " " +
      x +
      " " +
      y;
  }
  return (
    <svg
      className="spark"
      viewBox="0 0 116 48"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={"spark" + n} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".27" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " L115 48 L0 48Z"} fill={"url(#spark" + n + ")"} />
      <path
        d={d}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}
function MapMotif() {
  return (
    <svg className="map" viewBox="0 0 130 100" aria-hidden="true">
      <defs>
        <pattern
          id="roads"
          width="40"
          height="34"
          patternTransform="rotate(-25)"
          patternUnits="userSpaceOnUse"
        >
          <rect width="40" height="34" fill="#f5f0df" />
          <path
            d="M0 0H40 V34H0Z M0 15H40M22 15V34"
            stroke="white"
            fill="none"
            strokeWidth="3"
          />
        </pattern>
      </defs>
      <rect width="130" height="100" fill="url(#roads)" />
      <path
        d="M10 0L20 33 64 52 91 116"
        fill="none"
        stroke="#c5ded9"
        strokeWidth="9"
      />
      <path
        d="M-4 88L64 52 142 17 M70 -12L86 25 120 96"
        fill="none"
        stroke="#fff"
        strokeWidth="8"
      />
      <path
        d="M-4 88L64 52 142 17 M70 -12L86 25 120 96"
        fill="none"
        stroke="#e5cf9e"
        strokeWidth="3"
      />
      <circle cx="75" cy="52" r="9" fill="#b07720" opacity=".23" />
      <g transform="translate(59 20)">
        <MapPin size={32} fill="#b17a25" color="#fff" strokeWidth="1.6" />
      </g>
    </svg>
  );
}
export function Telemetry({
  stations,
  s,
  idx,
  live,
  tick,
  detail,
}: {
  s: Sensor;
  stations: Station[];
  idx: number;
  live: boolean;
  tick: number;
  detail: (n: number) => void;
}) {
  return (
    <div className="telemetry">
      {sensorNames.slice(0, 4).map((name, i) => {
        const Icon = sensorIcons[i];
        return (
          <button
            className={"card sensor s" + i}
            key={name}
            onClick={() => detail(i)}
          >
            <span className="tileLabel">
              <i>
                <Icon />
              </i>
              {name}
            </span>
            <strong>
              {
                [
                  <>
                    {s.temp.toFixed(1)}
                    <em> °C</em>
                  </>,
                  <>
                    {s.hum}
                    <em> %</em>
                  </>,
                  live ? "GPS fix" : stations[idx].name,
                  LIMIT - s.people + " free",
                ][i]
              }
            </strong>
            <span className="sub">
              {
                [
                  live ? "Blynk reading" : "Cabin sensor",
                  live ? "Blynk reading" : "Relative humidity",
                  coord(s),
                  "Of 50 passenger spaces",
                ][i]
              }
            </span>
            {i < 2 && !live ? (
              <Spark n={i} tick={tick} />
            ) : i === 2 ? (
              <MapMotif />
            ) : i === 3 ? (
              <span className="seatMini" aria-hidden="true">
                {Array.from({ length: 50 }, (_, j) => (
                  <i key={j} className={j < s.people ? "occupied" : ""} />
                ))}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
export function SensorDetail({
  id,
  s,
  live,

  devices,
}: {
  id: number;
  s: Sensor;
  live: boolean;

  devices: () => void;
}) {
  const Icon = sensorIcons[id] || Cpu;
  return (
    <div className="block">
      <div className="readout">
        <Icon />
        <strong>
          {
            [
              s.temp.toFixed(1) + " °C",
              s.hum + "% RH",
              coord(s),
              LIMIT - s.people + " spaces free",
              s.people + " / 50",
            ][id]
          }
        </strong>
      </div>
      <p>
        {live ? "Last Blynk read. " : "Simulated reading. "}
        {
          [
            "This is the temperature inside the vehicle. The demo uses a small variation around each stop’s temperature.",
            "Relative humidity inside the vehicle. A higher percentage indicates more moisture relative to saturation.",
            "The demo places the vehicle at the selected station. The small street graphic is illustrative. Hardware mode displays the supplied coordinates.",
            "Available capacity is 50 minus the current onboard count. This refers only to the monitored vehicle. Check actual booking availability with APSRTC.",
            "The ESP32-S3 Cam should send a count of passengers currently onboard. The dashboard needs no photographs. The cabin diagram illustrates occupancy, not seat assignments.",
          ][id]
        }
      </p>

      <button className="btn outline" onClick={devices}>
        <Waypoints /> Device settings
      </button>
    </div>
  );
}
