// Mesure la durée de chaque réplique (WAV) et écrit src/durees.json : les deux vidéos se recalent dessus.
// Usage : node scripts/durees.mjs [temoin|finale]   (préfixe des fichiers dans public/voix/)
// Avec « finale », une réplique pas encore enregistrée garde sa voix provisoire (temoin-<réplique>.wav).
import fs from "node:fs";
import { execSync } from "node:child_process";

const prefixe = process.argv[2] ?? "temoin";
const repliques = JSON.parse(fs.readFileSync("src/voix.json", "utf8"));
const dispo = fs.readdirSync("public/voix");

function secondesDe(fichier) {
  if (fichier.endsWith(".wav")) {
    const b = fs.readFileSync(fichier);
    const byteRate = b.readUInt32LE(28);
    let off = 12, data = 0;
    while (off < b.length - 8) {
      const id4 = b.toString("ascii", off, off + 4), taille = b.readUInt32LE(off + 4);
      if (id4 === "data") { data = Math.min(taille, b.length - off - 8); break; }
      off += 8 + taille + (taille % 2);
    }
    return data / byteRate;
  }
  const sortie = execSync(`npx remotion ffprobe -v error -show_entries format=duration -of csv=p=0 "${fichier}"`).toString();
  return parseFloat(sortie.trim().split("\n").pop());
}

const out = {};
const provisoires = [];
for (const { id, qui } of repliques) {
  let f = dispo.find((x) => x.startsWith(`${prefixe}-${id}.`));
  if (!f && prefixe !== "temoin") { f = dispo.find((x) => x.startsWith(`temoin-${id}.`)); if (f) provisoires.push(id); }
  if (!f) throw new Error(`voix manquante : ${prefixe}-${id}.* (et pas de voix provisoire)`);
  const fichier = `public/voix/${f}`;
  const secondes = secondesDe(fichier);
  out[id] = { fichier: fichier.replace("public/", ""), secondes: Math.round(secondes * 100) / 100 };
  console.log(`${id.padEnd(9)} ${qui.padEnd(6)} ${secondes.toFixed(2)} s  (${fichier})`);
}
const total = Object.values(out).reduce((s, v) => s + v.secondes, 0);
console.log(`total des répliques : ${total.toFixed(1)} s`);
if (provisoires.length) console.log(`voix provisoire gardée pour : ${provisoires.join(", ")}`);
fs.writeFileSync("src/durees.json", JSON.stringify(out, null, 1));
