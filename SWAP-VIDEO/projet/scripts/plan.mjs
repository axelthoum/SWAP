// Affiche le plan des deux versions : scènes, répliques, durées (sans rendre la vidéo).
// Usage : node scripts/plan.mjs [A|B]
import { build } from "esbuild";
import fs from "node:fs";
const out = "out/plan.mjs";
fs.mkdirSync("out", { recursive: true });
await build({ entryPoints: ["src/timeline.ts"], bundle: true, platform: "node", format: "esm", outfile: out, logLevel: "error" });
const { TIMELINES } = await import(`../${out}?${Date.now()}`);
const t = (f) => { const x = f / 30; return `${Math.floor(x / 60)}:${(x % 60).toFixed(1).padStart(4, "0")}`; };
for (const v of process.argv[2] ? [process.argv[2]] : ["B", "A"]) {
  const tl = TIMELINES[v];
  console.log(`\n=== Version ${v} : ${t(tl.duree)} (${tl.duree} images) ===`);
  for (const s of tl.scenes) {
    console.log(`${t(s.debut).padStart(7)}  ${s.id.padEnd(14)} ${(s.duree / 30).toFixed(1).padStart(5)} s`);
    for (const r of s.repliques) console.log(`           ${t(r.debut)}  ${r.id.padEnd(9)} ${(r.duree / 30).toFixed(1)} s  ${r.texte}`);
  }
}
// Détail des étapes d'une scène : node scripts/plan.mjs B pistes
if (process.argv[3]) {
  const tl = TIMELINES[process.argv[2]];
  const s = tl.scenes.find((x) => x.id === process.argv[3]);
  for (const e of tl.etapes) if (e.debut >= s.appDebut && e.debut < s.appDebut + s.duree)
    console.log(`  ${t(s.debut + e.debut - s.appDebut)}  ${e.img.padEnd(36)} d=${e.d} ${e.action ? e.action.type : ""} ${e.surlignages.length ? "surl×" + e.surlignages.length : ""}`);
}
