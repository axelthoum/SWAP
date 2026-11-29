// Rend quelques images fixes de contrôle : node scripts/controle.mjs B 100 400 1200 ...
// (avec « s » devant un nombre : seconde, ex. s12.5)
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";
const [version, ...reste] = process.argv.slice(2);
const frames = reste.map((x) => (x.startsWith("s") ? Math.round(parseFloat(x.slice(1)) * 30) : Number(x)));
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const id = `SwapDemo${version}`;
const composition = await selectComposition({ serveUrl, id });
fs.mkdirSync("out/controle", { recursive: true });
for (const frame of frames) {
  const output = `out/controle/${version}-${String(frame).padStart(4, "0")}.jpg`;
  await renderStill({ serveUrl, composition, frame, output, imageFormat: "jpeg", jpegQuality: 85 });
  console.log(output);
}
