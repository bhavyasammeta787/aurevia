import type { Departure, Network } from "./buses.ts";
import type { Station } from "./twin.ts";
import { dayString } from "./booking.ts";
import { istTime } from "./buses.ts";

export type Search = { from: string; to: string; number: string };
export const blankSearch: Search = { from: "", to: "", number: "" };
export type Selection = { bus: Departure; stops: Station[]; key: string };
export function routeFor(net: Network, bus: Departure): Selection {
  const calls = net.trips.find((t) => t[0] === bus.id)?.[3];
  if (!calls) throw new Error("Unknown departure");
  const stops: Station[] = [];
  let midnight = 0,
    complete = false;
  for (let k = 0; k < calls.length; k += 3) {
    const seq = calls[k + 2];
    if (!stops.length && seq !== bus.seq) continue;
    const [id, name, lat, lon] = net.stops[calls[k]];
    if (!stops.length) midnight = bus.at - calls[k + 1] * 60000;
    const at = calls[k + 1] < 0 ? undefined : midnight + calls[k + 1] * 60000;
    const variation = (Number(id) % 17) / 10;
    stops.push({
      id,
      name,
      lat,
      lon,
      at,
      temp: 27 + variation,
      hum: 55 + (Number(id) % 8),
    });
    if (seq === bus.endSeq) {
      complete = true;
      break;
    }
  }
  if (
    !complete ||
    stops.length < 2 ||
    stops[0].id !== bus.fromId ||
    stops.at(-1)!.id !== bus.toId
  )
    throw new Error("Stops do not match this trip");
  return {
    bus,
    stops,
    key: ["aurevia", "history", net.version, bus.id, bus.seq, bus.endSeq].join(
      ":",
    ),
  };
}
export function journeyFor(bus: Departure) {
  return {
    from: bus.fromId,
    to: bus.toId,
    date: dayString(bus.at),
    service: (bus.number || bus.id) + " · " + istTime(bus.at) + " IST",
  };
}
export function trackWindow(length: number, index: number) {
  const size = Math.min(5, length),
    start = Math.min(Math.max(0, index - 2), length - size);
  return { start, size, pos: index - start };
}
