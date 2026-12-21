import { useState } from "react";
import {
  ChartNoAxesCombined,
  NotebookPen,
  BrainCircuit,
  ChartColumn,
  Info,
  Check,
  RotateCcw,
} from "lucide-react";
import {
  ahead,
  type Station,
  modelTitle,
  pc,
  validHistory,
  sampleHistory,
} from "../lib/twin";
import type { RecordRow, Method } from "../lib/twin";
import { Track } from "./widgets";
export function Predictions({
  stations,
  idx,
  people,
  history,
  method,
  setMethod,
  editor,
  full,
  move,
}: {
  idx: number;
  people: number;
  stations: Station[];
  history: RecordRow[][];
  method: Method;
  setMethod: (m: Method) => void;
  editor: (i: number) => void;
  full: boolean;
  move: (i: number) => void;
}) {
  const rows = ahead(idx, people, history, method, stations),
    p = rows[0],
    other = ahead(
      idx,
      people,
      history,
      method === "average" ? "knn" : "average",
      stations,
    )[0];
  return (
    <>
      <section className="card forecast">
        <div className="spread wrap">
          <h3 className="withIcon">
            <ChartNoAxesCombined />
            Next station forecast
          </h3>
          <div className="row wrap">
            <div className="switch">
              <button
                aria-pressed={method === "average"}
                onClick={() => setMethod("average")}
              >
                <ChartColumn />
                Average
              </button>
              <button
                aria-pressed={method === "knn"}
                onClick={() => setMethod("knn")}
              >
                <BrainCircuit />
                ML model
              </button>
            </div>
            <button
              className="btn outline small"
              onClick={() => editor(p ? idx + 1 : idx)}
            >
              <NotebookPen />
              Edit history
            </button>
          </div>
        </div>
        {p ? (
          <>
            <div className="predictionGrid">
              <div>
                <small>{modelTitle(method)} · Demo history</small>
                <h2>{p.name}</h2>
                <p>
                  {p.off} alighting · {p.on} boarding
                  {p.waiting ? " · " + p.waiting + " waiting" : ""}
                </p>
              </div>
              <div className="predCount">
                <strong>{p.count}</strong>
                <span>/ 50</span>
                <p>{pc(p.count)}% occupied</p>
              </div>
              <div className="bars">
                {[{ name: stations[idx].name, count: people }, ...rows].map(
                  (r, i) => (
                    <button
                      key={i}
                      onClick={() => editor(idx + i)}
                      title={"Edit " + r.name + " history"}
                    >
                      <span>{r.count}</span>
                      <i
                        style={{ height: Math.max(2, r.count * 1.15) + "px" }}
                      />
                      {r.name}
                    </button>
                  ),
                )}
              </div>
            </div>
            <p className="fine">
              <Info size={15} />
              {method === "average"
                ? "Statistical estimate based on seven recorded trips."
                : "K-nearest neighbours regression using the three closest arriving loads."}{" "}
              {full ? "" : "Change the history to test another scenario."}
            </p>
          </>
        ) : (
          <div className="block">
            <h2>End of route</h2>
            <p>
              You reached {stations.at(-1)?.name}. Select a previous stop to
              continue.
            </p>
            <button className="btn dark" onClick={() => move(0)}>
              Return to {stations[0].name}
            </button>
          </div>
        )}
        {full && <Track stations={stations} idx={idx} move={move} />}
      </section>
      {full && p && (
        <div className="duo">
          <section className="card pad">
            <h3>Forecast breakdown</h3>
            <p className="intro">
              Projected load after each stop, starting with {people} onboard.
              Select a row to edit its history.
            </p>
            <div className="gridrow colLabels">
              <span>Station</span>
              <span>Off</span>
              <span>On</span>
              <span>Load</span>
            </div>
            {rows.map((r, i) => (
              <button
                key={i}
                className="gridrow full"
                onClick={() => editor(idx + i + 1)}
              >
                <b>{r.name}</b>
                <span>−{r.off}</span>
                <span>+{r.on}</span>
                <b>{r.count}</b>
              </button>
            ))}
          </section>
          <section className="card pad block">
            <h3>How it works</h3>
            <div className="formula">
              {people} − {p.off} + {p.on} = <b>{p.count} passengers</b>
            </div>
            <p>
              For {p.name}, the statistical estimate is{" "}
              <b>{method === "average" ? p.count : other.count}</b>. It uses all
              seven trips. The ML prediction is{" "}
              <b>{method === "knn" ? p.count : other.count}</b>. It uses
              k-nearest neighbours with k = 3 and incoming occupancy as its only
              feature.
            </p>
            <p>
              The model predicts boarding and alighting separately. We round
              each count, let people off first and cap the onboard count at 50.
              These are demo records. Accuracy on real trips has not been
              measured.
            </p>
          </section>
        </div>
      )}
    </>
  );
}
export function History({
  stations,
  history,
  start,
  save,
}: {
  stations: Station[];
  history: RecordRow[][];
  start: number;
  save: (h: RecordRow[][]) => void;
}) {
  type Row = Record<keyof RecordRow, string>;
  const fields = ["load", "off", "on"] as const;
  const asText = (r: RecordRow): Row => ({
    load: String(r.load),
    off: String(r.off),
    on: String(r.on),
  });
  const [rows, setRows] = useState(() =>
    history.map((group) => group.map(asText)),
  );
  const [i, setI] = useState(start);
  const values = rows.map((group) =>
    group.map((r) => ({ load: +r.load, on: +r.on, off: +r.off })),
  );
  const valid =
    validHistory(values, stations.length) &&
    rows.every((group) => group.every((r) => fields.every((k) => r[k] !== "")));
  return (
    <form
      className="block history"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid) save(values);
      }}
    >
      <p>
        Seven sample trips per station. Edit a record to update both methods.
        Changes stay in this browser.
      </p>
      <label>
        Station
        <select value={i} onChange={(e) => setI(+e.target.value)}>
          {stations.map((s, n) => (
            <option value={n} key={n}>
              {s.name}
            </option>
          ))}
        </select>
      </label>
      <div>
        <div className="gridrow colLabels">
          <span>Trip</span>
          <span>Arriving</span>
          <span>Alight</span>
          <span>Board</span>
        </div>
        {rows[i].map((r, n) => (
          <div className="gridrow" key={n}>
            <span>{n + 1}</span>
            {fields.map((k) => (
              <input
                key={k}
                aria-label={"Trip " + (n + 1) + " " + k}
                inputMode="numeric"
                value={r[k]}
                onFocus={(e) => e.target.select()}
                onChange={(e) => {
                  const value = e.target.value;
                  if (/^\d{0,2}$/.test(value))
                    setRows(
                      rows.map((a, j) =>
                        i !== j
                          ? a
                          : a.map((b, m) =>
                              m === n ? { ...b, [k]: value } : b,
                            ),
                      ),
                    );
                }}
              />
            ))}
          </div>
        ))}
      </div>
      {!valid && (
        <p className="error" role="alert">
          Check all stops. Use whole counts from 0 to 50. Alighting cannot
          exceed arrivals and final load cannot exceed 50.
        </p>
      )}
      <div className="spread wrap">
        <button
          type="button"
          className="textbtn"
          onClick={() =>
            setRows(
              rows.map((a, n) =>
                n === i ? sampleHistory(stations.length)[n].map(asText) : a,
              ),
            )
          }
        >
          <RotateCcw />
          Reset this station
        </button>
        <button className="btn dark" disabled={!valid}>
          <Check />
          Save history
        </button>
      </div>
    </form>
  );
}
