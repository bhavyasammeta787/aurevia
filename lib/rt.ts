import type { Changes, Update } from "./buses";
type Source = {
  header: { timestamp: string; feedVersion: string };
  entity: {
    tripUpdate?: {
      trip: { tripId: string; startDate: string; scheduleRelationship: string };
      timestamp: string;
      stopTimeUpdate?: {
        stopSequence: number;
        stopId: string;
        scheduleRelationship: string;
        arrival?: { time?: string };
        departure?: { time?: string };
      }[];
    };
  }[];
};
export function extract(feed: Source, stop: string): Changes {
  const rows: Update[] = [];
  for (const { tripUpdate: u } of feed.entity) {
    if (!u) continue;
    for (const s of u.stopTimeUpdate || []) {
      if (s.stopId !== stop) continue;
      rows.push({
        id: u.trip.tripId,
        day: u.trip.startDate,
        sequence: s.stopSequence,
        eta: Number(s.arrival?.time || s.departure?.time || 0) * 1000,
        asof: Number(u.timestamp) * 1000,
        skip:
          s.scheduleRelationship === "SKIPPED" ||
          u.trip.scheduleRelationship === "CANCELED",
      });
    }
  }
  return {
    version: feed.header.feedVersion,
    time: Number(feed.header.timestamp) * 1000,
    rows,
  };
}
