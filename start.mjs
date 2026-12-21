// Local distribution. No external runtime dependencies or cloud login needed.
import { createServer } from "node:http";
import { readFile, existsSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { readBlynk, getUpdates } from "./local/backend.mjs";
const base = new URL("./", import.meta.url);
const secrets = new URL(".env.local", base);
const run =
  !!process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url;
if (run && existsSync(secrets)) process.loadEnvFile(fileURLToPath(secrets));
const port = Number(process.env.PORT || 5173);
if (!Number.isInteger(port) || port < 1 || port > 65535)
  throw Error("Invalid port");
const address = "127.0.0.1:" + port;
const home = "http://" + address;
const types = {
  html: "text/html; charset=utf-8",
  js: "text/javascript; charset=utf-8",
  css: "text/css; charset=utf-8",
  bin: "application/octet-stream",
  svg: "image/svg+xml",
  png: "image/png",
  ttf: "font/ttf",
  txt: "text/plain; charset=utf-8",
};
const files = new Map([
  ["/", "local/index.html"],
  ["/client.js", "local/client.js"],
  ["/globals.css", "app/globals.css"],
]);
for (const file of [
  "favicon.svg",
  "aurevia.png",
  "data/apsrtc.bin",
  "data/ODbL.txt",
  ...[
    "DMSans400",
    "DMSans500",
    "DMSans600",
    "DMSans700",
    "Newsreader400",
    "Newsreader500",
  ].map((f) => "fonts/" + f + ".ttf"),
])
  files.set("/" + file, "public/" + file);
export async function handle(req, res, env = process.env) {
  const fail = (status) => {
    res.writeHead(status);
    res.end();
  };
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  try {
    if (req.method !== "GET") return fail(405);
    if (
      req.headers.host !== address &&
      req.headers.host !== "localhost:" + port
    )
      return fail(403);
    const url = new URL(req.url, home);
    const file = files.get(url.pathname);
    if (file) {
      readFile(new URL(file, base), (err, bytes) => {
        if (err) return fail(404);
        res.writeHead(200, { "Content-Type": types[file.split(".").pop()] });
        res.end(bytes);
      });
      return;
    }
    if (
      req.headers["sec-fetch-site"] &&
      req.headers["sec-fetch-site"] !== "same-origin"
    )
      return fail(403);
    if (
      req.headers.origin &&
      req.headers.origin !== "http://" + req.headers.host
    )
      return fail(403);
    if (url.pathname === "/api/telemetry") {
      const data = await readBlynk(env);
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
      return;
    }
    if (url.pathname === "/api/updates") {
      const result = await getUpdates(new Request(url));
      res.writeHead(result.status, { "Content-Type": "application/json" });
      res.end(await result.text());
      return;
    }
    fail(404);
  } catch {
    fail(503);
  }
}
if (run) {
  const server = createServer(handle);
  server.once("error", (e) => {
    console.error(
      e.code === "EADDRINUSE"
        ? "Port " +
            port +
            " is in use. Stop the previous copy or set PORT to another port."
        : "Could not start the local website.",
    );
    process.exitCode = 1;
  });
  server.listen(port, "127.0.0.1", () => {
    console.log(
      "\nAurevia is ready at " +
        home +
        "/\nKeep this window open. Press Ctrl+C to stop.\n",
    );
    if (process.platform === "win32" && process.argv.includes("--open")) {
      const child = spawn("explorer.exe", [home + "/"], {
        detached: true,
        stdio: "ignore",
      });
      child.on("error", () =>
        console.log("Open " + home + " in your browser."),
      );
      child.unref();
    }
  });
}
