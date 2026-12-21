import { build } from "esbuild";
import { copyFile, mkdir } from "node:fs/promises";
await build({
  entryPoints: ["local/client.tsx"],
  bundle: true,
  minify: true,
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  outfile: "local/client.js",
  define: { "process.env.NODE_ENV": '"production"' },
});
await build({
  entryPoints: ["local/backend.ts"],
  bundle: true,
  format: "esm",
  platform: "node",
  target: "node22",
  outfile: "local/backend.mjs",
});
await mkdir("local/licenses", { recursive: true });
for (const dep of ["react", "react-dom", "scheduler", "lucide-react"]) {
  await copyFile(
    "node_modules/" + dep + "/LICENSE",
    "local/licenses/" + dep + ".txt",
  );
}
