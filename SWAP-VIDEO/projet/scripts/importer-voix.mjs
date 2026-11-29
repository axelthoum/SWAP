// Importe les vraies voix : coupe les blancs du début et de la fin, égalise le volume (-16 LUFS),
// convertit en WAV dans public/voix/finale-<réplique>.wav, puis recale les deux vidéos (src/durees.json).
// Une réplique = un fichier, nommé avec l'identifiant de src/voix.json : finale-09-rayan.m4a (ou 09-rayan.m4a).
// Les répliques pas encore enregistrées gardent la voix provisoire : on peut enregistrer petit à petit.
// Usage : node scripts/importer-voix.mjs [dossier]          (par défaut : ../voix)
//         node scripts/importer-voix.mjs public/voix/brut --temoin   (voix provisoires -> temoin-<réplique>.wav)
import fs from "node:fs";
import path from "node:path";
import { spawnSync, execSync } from "node:child_process";

const args = process.argv.slice(2);
const temoin = args.includes("--temoin");
const DOSSIER = args.find((a) => !a.startsWith("--")) ?? (fs.existsSync("../voix") ? "../voix" : "C:/Users/axelt/OneDrive/Bureau/PERSO/SWAP/SWAP-VIDEO/voix");
const PREFIXE = temoin ? "temoin" : "finale";
const repliques = JSON.parse(fs.readFileSync("src/voix.json", "utf8"));
const ffmpeg = (a) => spawnSync("npx", ["remotion", "ffmpeg", "-hide_banner", ...a], { shell: true, encoding: "utf8" });
const fichiers = fs.readdirSync(DOSSIER);

const manquantes = [];
for (const { id, qui } of repliques) {
  const f = fichiers.find((x) => x.toLowerCase().startsWith(`finale-${id}.`) || x.toLowerCase().startsWith(`${id}.`));
  if (!f) { manquantes.push(`${id} (${qui})`); continue; }
  const source = path.join(DOSSIER, f);
  // 1) repérer les silences
  const r = ffmpeg(["-i", `"${source}"`, "-af", "silencedetect=noise=-40dB:d=0.2", "-f", "null", "-"]);
  const log = r.stderr;
  const duree = (() => { const m = /Duration: (\d+):(\d+):([\d.]+)/.exec(log); return m ? +m[1] * 3600 + +m[2] * 60 + +m[3] : NaN; })();
  const debuts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => +m[1]);
  const fins = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => +m[1]);
  let debut = 0, fin = duree;
  if (debuts.length && debuts[0] < 0.05 && fins.length) debut = Math.max(0, fins[0] - 0.08);
  const dernierDebut = debuts[debuts.length - 1];
  if (debuts.length && (fins.length < debuts.length || fins[fins.length - 1] > duree - 0.05) && dernierDebut > debut) fin = Math.min(duree, dernierDebut + 0.15);
  // 2) couper + égaliser le volume
  const sortie = `public/voix/${PREFIXE}-${id}.wav`;
  const c = ffmpeg(["-y", "-ss", debut.toFixed(3), "-to", fin.toFixed(3), "-i", `"${source}"`, "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-ac", "1", sortie]);
  if (c.status !== 0) { console.error(c.stderr.split("\n").slice(-5).join("\n")); process.exit(1); }
  console.log(`${id.padEnd(9)} ${f} : ${duree.toFixed(2)} s -> ${(fin - debut).toFixed(2)} s (coupé ${debut.toFixed(2)} s au début, ${(duree - fin).toFixed(2)} s à la fin)`);
}
if (manquantes.length) console.warn(`\nPas encore enregistrées (la voix provisoire reste) : ${manquantes.join(", ")}`);
execSync(`node scripts/durees.mjs ${PREFIXE}`, { stdio: "inherit" });
