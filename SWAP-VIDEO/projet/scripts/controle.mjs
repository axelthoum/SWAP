// Rend quelques images fixes de contrôle : node scripts/controle.mjs 100 400 1200 ...
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";
import path from "node:path";
import fs from "node:fs";
const frames = process.argv.slice(2).map(Number);
const serveUrl = await bundle({ entryPoint: path.resolve("src/index.ts") });
const composition = await selectComposition({ serveUrl, id: "SwapDemoMuette", inputProps: { voix: false } });
fs.mkdirSync("out/controle", { recursive: true });
for (const frame of frames) {
  const output = `out/controle/f${String(frame).padStart(4, "0")}.jpg`;
  await renderStill({ serveUrl, composition, frame, output, imageFormat: "jpeg", jpegQuality: 85, inputProps: { voix: false } });
  console.log(output);
}
