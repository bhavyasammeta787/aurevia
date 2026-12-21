import { useEffect, useState } from "react";
import {
  CreditCard,
  Ticket,
  BusFront,
  Copy,
  Check,
  ShieldCheck,
  IdCard,
  CalendarDays,
} from "lucide-react";
import { loadNetwork } from "../lib/buses";
import type { Network } from "../lib/buses";
import { bookingURL, options, tripError, dayString } from "../lib/booking";
import type { Journey, PassKey } from "../lib/booking";
import { Place } from "./assistant";

export function Tickets({
  plan,
  initial,
  find,
  now,
}: {
  plan: Journey;
  initial: PassKey;
  find: (p: [string, string]) => void;
  now: number;
}) {
  const [net, setNet] = useState<Network>(),
    [fail, setFail] = useState(false);
  const [trip, setTrip] = useState<Journey>(plan),
    [pass, pick] = useState<PassKey>(initial);
  const [copied, copy] = useState("");
  useEffect(() => {
    loadNetwork()
      .then(setNet)
      .catch(() => setFail(true));
  }, []);
  const from = net?.stops.find((s) => s[0] === trip.from),
    to = net?.stops.find((s) => s[0] === trip.to);
  const invalid = tripError(trip, now);
  function change(patch: Partial<Journey>) {
    setTrip({ ...trip, ...patch, service: undefined });
    copy("");
  }
  const summary = [from?.[1] + " to " + to?.[1], trip.date, trip.service]
    .filter(Boolean)
    .join(" · ");
  async function copyTrip() {
    try {
      await navigator.clipboard.writeText(summary);
      copy("Trip copied");
    } catch {
      copy("Select the trip summary above to copy it manually.");
    }
  }
  return (
    <>
      <div className="duo services">
        <section className="card pad block">
          <h3 className="withIcon">
            <Ticket />
            Bus ticket
          </h3>
          <p>
            Plan a trip, then check fares and book a reservable service with
            APSRTC.
          </p>
          {net ? (
            <>
              <div className="ticketPlaces">
                <Place
                  label="From"
                  stop={from}
                  net={net}
                  choose={(s) => change({ from: s?.[0] || "" })}
                />
                <Place
                  label="To"
                  stop={to}
                  net={net}
                  choose={(s) => change({ to: s?.[0] || "" })}
                />
              </div>
              <label>
                Travel date in India
                <input
                  className="journeyDate"
                  type="date"
                  value={trip.date}
                  min={dayString(now)}
                  onChange={(e) => change({ date: e.target.value })}
                />
              </label>
              {invalid ? (
                <p className="error" role="alert">
                  {invalid}
                </p>
              ) : (
                <>
                  <div className="journey">
                    <div className="spread">
                      <small>Trip plan · Unreserved</small>
                      <BusFront />
                    </div>
                    <h2>
                      {from?.[1]} to {to?.[1]}
                    </h2>
                    <div className="row">
                      <CalendarDays />
                      {trip.date}
                      {trip.service ? " · " + trip.service : ""}
                    </div>
                  </div>
                  <div className="spread wrap">
                    <button className="textbtn" onClick={copyTrip}>
                      {copied === "Trip copied" ? <Check /> : <Copy />}
                      {copied || "Copy trip details"}
                    </button>
                    <button
                      className="textbtn"
                      onClick={() => find([trip.from, trip.to])}
                    >
                      Next 24 hours
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <p>
              {fail
                ? "Stop search unavailable. Book directly on APSRTC."
                : "Loading stops…"}
            </p>
          )}
          <p className="bookingNote">
            Enter the trip again on APSRTC. It confirms the fare, seat and
            payment. Some local services may not offer advance reservations.
          </p>
          {invalid && net ? (
            <button disabled className="btn dark">
              Book on APSRTC
            </button>
          ) : (
            <a
              className="btn dark"
              href={bookingURL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Ticket />
              Book on APSRTC
            </a>
          )}
        </section>
        <section className="card pad block">
          <h3 className="withIcon">
            <IdCard />
            Bus pass
          </h3>
          <p>
            Apply for a new pass, pay for a registered pass or renew an existing
            one.
          </p>
          <div className="passChoices">
            {(Object.keys(options) as PassKey[]).map((k) => (
              <button key={k} aria-pressed={pass === k} onClick={() => pick(k)}>
                <i />
                {options[k].label}
              </button>
            ))}
          </div>
          <div className="passInfo">
            <h3>{options[pass].label}</h3>
            <p>{options[pass].description}</p>
          </div>
          <a
            className="btn gold"
            href={options[pass].url}
            rel="noopener noreferrer"
            target="_blank"
          >
            <CreditCard />
            {options[pass].button}
          </a>
          <a
            target="_blank"
            rel="noopener noreferrer"
            href="https://buspassonline.apsrtconline.in/trace"
          >
            Find a registration ID
          </a>
        </section>
      </div>
      <div className="notice serviceNote">
        <ShieldCheck />
        <p>
          Official checkout opens in a new tab. Aurevia does not take payment,
          issue travel documents or hold seats. Only an APSRTC confirmation is
          valid for travel. Simulated occupancy is unrelated to ticket
          availability.
        </p>
      </div>
    </>
  );
}
