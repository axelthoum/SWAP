// Mesure la durée de chaque fichier de voix (WAV) et écrit src/durees.json.
// Usage : node scripts/durees.mjs [temoin|finale]   (préfixe des fichiers dans public/voix/)
// Pour des fichiers non WAV (m4a, mp3), la durée est lue avec « npx remotion ffprobe ».
import fs from "node:fs";
import { execSync } from "node:child_process";

const prefixe = process.argv[2] ?? "temoin";
const scenes = JSON.parse(fs.readFileSync("src/voix.json", "utf8"));
const out = {};
for (const { id } of scenes) {
  const candidats = fs.readdirSync("public/voix").filter((f) => f.startsWith(`${prefixe}-${id}.`));
  if (!candidats.length) throw new Error(`voix manquante : ${prefixe}-${id}.*`);
  const fichier = `public/voix/${candidats[0]}`;
  let secondes;
  if (fichier.endsWith(".wav")) {
    const b = fs.readFileSync(fichier);
    const byteRate = b.readUInt32LE(28);
    let off = 12, data = 0;
    while (off < b.length - 8) {
      const id4 = b.toString("ascii", off, off + 4), taille = b.readUInt32LE(off + 4);
      if (id4 === "data") { data = taille; break; }
      off += 8 + taille + (taille % 2);
    }
    secondes = data / byteRate;
  } else {
    const sortie = execSync(`npx remotion ffprobe -v error -show_entries format=duration -of csv=p=0 "${fichier}"`).toString();
    secondes = parseFloat(sortie.trim().split("\n").pop());
  }
  out[id] = { fichier: fichier.replace("public/", ""), secondes: Math.round(secondes * 100) / 100 };
  console.log(`${id.padEnd(10)} ${secondes.toFixed(2)} s  (${fichier})`);
}
const total = Object.values(out).reduce((s, v) => s + v.secondes, 0);
console.log(`total voix : ${total.toFixed(1)} s`);
fs.writeFileSync("src/durees.json", JSON.stringify(out, null, 1));
