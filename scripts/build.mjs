import { readFileSync } from "node:fs";

import { build } from "esbuild";

// The version lives in package.json only; the banner and the card both read it from there.
const { version } = JSON.parse(readFileSync("package.json", "utf8"));

await build({
  entryPoints: ["src/screensaver-clock.js"],
  outfile: "screensaver-clock.js",
  bundle: true,
  format: "iife",
  target: ["es2022"],
  legalComments: "none",
  banner: { js: `/* Screensaver Clock v${version} */` },
  define: { __CARD_VERSION__: JSON.stringify(version) },
});
