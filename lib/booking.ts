import { istDate } from "./buses.ts";
export const bookingURL = "https://www.apsrtconline.in/eticket/";
const passURL = "https://buspassonline.apsrtconline.in/";
export const options = {
  payment: {
    label: "Pay for a pass",
    url: passURL + "?mode=getPaymentSearch",
    button: "Open APSRTC payment",
    description:
      "Already registered? Use Online Payment on the pass portal. Confirm the registration, route, validity and amount before paying.",
  },
  registration: {
    label: "New student pass",
    url: passURL + "registration",
    button: "Apply on APSRTC",
    description:
      "Choose the student category on APSRTC. College students can review the Above SSC application. Enter personal details and upload documents only there.",
  },
  renewal: {
    label: "Renew a pass",
    url: passURL + "renewal",
    button: "Renew on APSRTC",
    description:
      "Use your existing pass details on the renewal page. Check the new validity period and fee before you confirm.",
  },
  general: {
    label: "Other bus passes",
    url: passURL,
    button: "Browse APSRTC passes",
    description:
      "Check the official portal for available categories and application forms. Some passes may require a visit to an APSRTC counter.",
  },
};
export type PassKey = keyof typeof options;
export type Journey = {
  from: string;
  to: string;
  date: string;
  service?: string;
};
export function dayString(ms: number) {
  const s = istDate(ms);
  return s.slice(0, 4) + "-" + s.slice(4, 6) + "-" + s.slice(6);
}
export function tripError(j: Journey, now: number) {
  if (j.from === "invalid" || j.to === "invalid")
    return "Select a stop from the suggestions.";
  if (!j.from || !j.to) return "Choose both stops.";
  if (j.from === j.to) return "Choose two different stops.";
  const ms = Date.parse(j.date + "T00:00:00+05:30");
  if (
    !Number.isFinite(ms) ||
    dayString(ms) !== j.date ||
    j.date < dayString(now)
  )
    return "Select today or a future travel date.";
  return "";
}
