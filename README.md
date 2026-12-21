# Aurevia | Smart Transit Digital Twin

**AI Enhanced Smart Transit Monitoring System**

The app opens in **Bus finder**. Choose a departure to see **My bus** and **Predictions**. The vehicle follows the selected timetable segment. Its 50-place capacity, starting count of 32, cabin climate and passenger history are demonstration values. No bus is selected on launch.

## Start on Windows

Extract the entire ZIP. With [Node.js 24](https://nodejs.org/) installed, double-click **Start-Aurevia.cmd** in the Aurevia folder. Keep the terminal open and visit http://127.0.0.1:5173/ if necessary. Ctrl+C stops the server. This prebuilt version runs without npm installation. The local server listens only on your own computer. Leave it on the loopback address.

For macOS or Linux, open the Aurevia folder in Terminal and run `node start.mjs`. Use the address printed by the launcher. The same command works in Windows Command Prompt. Opening the HTML file directly skips the local server and will not work.

## Android test app

Open the supplied **Aurevia.apk** on Android 8 or later with a current Android System WebView. The app requests no permissions. It includes the timetable, local chat, simulation and forecasts. It uses scheduled departures only. Booking, pass and source links open external sites requiring an internet connection. Use the desktop version for the optional Blynk connection and online departure updates.

The APK is signed with a temporary test key. A future build signed with another key requires removing the old demo first, which clears its saved history. The source ZIP contains no signing keys. For your own repeatable builds, use a private keystore you control.

## Try the search and simulation

1. Tap Gudivada to Gudlavalleru under Quick routes. Alternatively, choose By bus number, enter 6557 and click Search buses.
2. Choose **Select bus** on a departure. Check the service ID, scheduled times and stops. Use Cabin view or tap a gold marker to inspect sensors.
3. Test boarding 20 passengers. With only 18 places free, the twin blocks this change. Enter 3 alighting, then apply. The new count is 32 − 3 + 20 = 49, or 98% occupancy.
4. Select another stop. Check how the simulated GPS and forecast change. In Predictions, compare Average and ML model. Edit and save the next station’s history to see how both methods respond.
5. Ask Aura “What is the next station?” or “Vijayawada to Gudivada”. Use Change bus to return to the search. Selecting a different departure resets the simulation and disconnects any hardware reading.
6. Reload to clear the selected bus and return to Bus finder. Your edited history stays in the same browser for the selected service and stop segment.

## Modify the source

Use Node.js 24. To rebuild after editing the TypeScript source, run these commands from the directory containing package.json.

```sh
npm ci
npm run build:local
npm test
node start.mjs
```

The prebuilt local client and backend are in local/. For the optional Vinext and Cloudflare Worker version use `npm run dev` or `npm run build`. Run `npx tsc --noEmit` and `npm run lint` for development checks. Deployment credentials are excluded.

To repackage the Android client, install Python 3, JDK 17 or 21, Android SDK Platform 35 and Build Tools 35.0.0. Set ANDROID_HOME to your SDK folder. Then run `python android/build.py` from the project root after rebuilding the local client. The default output is Aurevia.apk in the parent folder. The optional environment variables ANDROID_TOOLS and ANDROID_JAR can point to a custom build-tools directory and android.jar. To reuse a key, set AUREVIA_KEYSTORE and AUREVIA_STORE_PASSWORD in your build environment for a single-key keystore using a matching key password. Keep all keys and secrets outside this folder. Without those settings the script uses a temporary test key.

## Tickets and passes

Use Booking beside a departure to carry the selected journey into Tickets. You can also ask Aura to book a ticket or buy a bus pass. The trip plan validates dates in Indian Standard Time and lets you copy the summary. Enter the details on the [APSRTC booking site](https://www.apsrtconline.in/eticket/) to see actual fares and available seats. The schedule includes services that may have no online reservation option.

The [APSRTC pass portal](https://buspassonline.apsrtconline.in/) handles applications, online payment, registration lookup and renewal. The twin has no agency credentials or payment gateway. It issues no tickets, passes or confirmation numbers. Do not enter personal registration or payment data in the chat. The simulated passenger count never feeds the booking form.

## How the twin works

- The simulated cabin and seat positions illustrate aggregate occupancy. No camera images, names or individual seat detections are collected.
- Select a dot or use the previous and next controls to move the simulated vehicle. GPS uses the stop coordinates. The small street graphic and simulation sparklines are illustrations. Vehicle position is controlled manually. The illustration does not confirm the actual location or occupancy of an APSRTC bus.
- The seven sample trips at each stop record incoming load, people alighting and people boarding. These editable, synthetic records live in local browser storage. Changes persist in that browser only. The passenger count, station, chat and event log reset on reload.
- The statistical baseline takes the mean of alighting and boarding independently over seven records. The local ML option is unweighted k-nearest neighbours regression with k = 3. It selects the three closest incoming counts for that station by absolute distance, breaking ties by record order. It averages the two target values independently. Editing the records changes the training set immediately.
- Both methods round to whole passengers, limit alighting to the arriving load and limit boarding to free capacity. Unserved demand is reported separately. Each downstream forecast uses the previous projected load. A terminal record can yield a nonzero residual if the trip used for the forecast has more riders than the historical trips. No future load is produced beyond the last station. These results have no measured accuracy on real passenger data.
- Aura uses a local nearest-example classifier with TF-IDF weights, place matching and deterministic calculations. It can also use a browser's existing on-device language model for unmatched explanations when the Prompt API reports an available model. It does not automatically download one. There is no hosted generative AI account or remote chat log. The transit assistant is designed for transit questions.

## Private Blynk bridge

For a desktop test, create a private file named `.env.local` alongside start.mjs. Add one NAME=value per line using the server settings below. Restart the local server, choose a bus and use **Devices → Check Blynk**. Leave the file absent for simulation. The device readings describe your own connected prototype. The service selection alone cannot identify a physical APSRTC device. Keep this file out of shared ZIPs and version control. For the optional Worker development runtime use .dev.vars and the authenticated owner identity. The hosted version uses platform authentication. A self-hosted copy needs its own trusted authentication boundary. Never expose a server that trusts user ID headers directly to the public internet.

| Server setting | How to choose it |
| --- | --- |
| BLYNK_TOKEN | Store the device auth token as a server secret. Never share it in chat, screenshots or the browser. |
| BLYNK_HOST | Use the regional host shown in Blynk Console, for example blr1.blynk.cloud. Omit the scheme and path. The default is blynk.cloud. |
| BLYNK_PINS | Five comma-separated virtual pins in the order below. The default is V0,V1,V2,V3,V4. Match your existing dashboard. |

| Default | Required signal | Accepted value |
| --- | --- | --- |
| V0 | ESP32-S3 Cam processor's current onboard count | Integer 0 through 50 |
| V1 | Cabin temperature in °C | −50 through 100 |
| V2 | Relative humidity | 0 through 100 |
| V3 | Latitude in decimal degrees | −90 through 90 |
| V4 | Longitude in decimal degrees | −180 through 180 |

The firmware must supply an actual occupancy count. A frame's number of detected people near a door is insufficient to establish the number onboard. For a doorway camera, accumulate directional crossings with deduplication or supply a calibrated onboard counter. For a combined GPS stream, split it into two numeric pins or adapt the parser.

The server checks [online status](https://docs.blynk.io/en/blynk.cloud/device-https-api/is-device-connected) before [reading five pins](https://docs.blynk.io/en/blynk.cloud/device-https-api/get-multiple-datastream-values). Requests use HTTPS, restrict the host to Blynk Cloud, refuse redirects and return only validated fields. Keep upstream URLs and query strings out of logs. A wrong region may produce a redirect. Configure the correct region explicitly. No writes go to hardware.

The UI reads again every 20 seconds while connected. The last read time is the server poll time. The device API returns stored values without individual observation timestamps. Station selection remains manual for forecasting. A failed or invalid poll restores the previous simulation and its badge. The passenger controls are disabled in hardware mode. The bridge was verified with simulated API responses. Real hardware and credentials were unavailable during testing.

## APSRTC departure data

The bundled [reclaim.city community GTFS](https://github.com/reclaimchennai/apsrtc) is derived from the public APSRTC Live Track app and supplemental Neo2308 records. This is an independent project. It has no official agency API agreement. The source feed is dated 11 November 2026, version 202611111411. Its daily service calendar runs from 1 November 2026 to 31 October 2027. The daily assumption cannot guarantee operation on a specific day.

Bus finder and Aura use this timetable for direct trips over the next 24 hours in Asia/Kolkata. Choose exact stops if names are ambiguous. Chat favours the most frequently served match. Without an explicit route, chat uses the current stop and the selected destination or asks for stops. Number searches use the full trip from its scheduled origin. A scheduled time does not confirm actual operation, seat availability, cancellations or delays. Trips after midnight retain their original service day. Missing departure times are skipped.

For stop searches on desktop the server requests [community GTFS Realtime trip updates](https://maps.reclaim.city/apsrtc/rt/trip_updates.json) without sending the user’s question, coordinates or selected stop upstream. Only matching updates are returned to the page. An ETA means the estimated arrival at the boarding stop. It requires the feed version, trip ID, service date, stop ID and sequence to match, plus both feed and trip updates within five minutes. Bus finder refreshes the feed every 90 seconds. Chat is a snapshot at request time. With incomplete or unavailable updates the timetable remains usable. Verify travel through the [official APSRTC timetable](https://www.apsrtconline.in/eticket/timetable).

### Refresh the schedule

Download a compatible daily feed from the linked repository, then run the following with Python 3 and update the displayed dates, credits and test fixtures as appropriate.

```sh
python scripts/timetable.py apsrtc-gtfs.zip
npm test
```

The converted database in public/data/apsrtc.bin is gzip-compressed JSON and remains under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Credit reclaim.city, APSRTC Live Track, and Neo2308. See public/data/ODbL.txt. Street shapes and driver records are not included. DM Sans and Newsreader are bundled with their OFL notices. The bus illustration was created for this project.

## Source map

| File | Purpose |
| --- | --- |
| app/page.tsx and app/widgets.tsx | Dashboard state, passenger controls, vehicle, devices and sensors |
| app/predictions.tsx and lib/twin.ts | History editor, simulation and forecasts |
| app/tickets.tsx and lib/booking.ts | Journey planning, date validation and official checkout links |
| app/assistant.tsx and lib/aura.ts | Finder and chat interface, intent matching and calculations |
| lib/buses.ts and lib/rt.ts | Timetable, service dates and real-time matching |
| app/api/updates/route.ts | Fixed upstream feed and stop filter |
| app/api/telemetry/route.ts and lib/blynk.ts | Authenticated Blynk reads, validation and error handling |
| app/globals.css | Responsive layouts and visual design |
| lib/selection.ts | Selected route, history keys, booking and station navigation |
| android/ | Android activity, resources and test build script |
| start.mjs and local/ | Local web server and prebuilt application |
| tests/core.test.mjs | Automated tests with no network or credential requirement |

