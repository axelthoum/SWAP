// Recopie le projet vidéo dans le dépôt SWAP : sources dans SWAP-VIDEO/projet/, vidéos finies dans SWAP-VIDEO/.
// Usage (depuis ce dossier) : node scripts/publier.mjs [chemin de SWAP-VIDEO]
// Le projet de travail reste hors de OneDrive (node_modules pèse environ 1 Go) ; le dépôt n'en garde que les sources.
import fs from "node:fs";
import path from "node:path";

const DEPOT = process.argv[2] ?? "C:/Users/axelt/OneDrive/Bureau/PERSO/SWAP/SWAP-VIDEO";
const dest = path.join(DEPOT, "projet");
const SOURCES = ["src", "scripts", "public", "script-pitch", "package.json", "package-lock.json", "tsconfig.json", "remotion.config.ts", "README.md", ".gitignore"];
const VIDEOS = [
  ["out/swap-demo-voix-temoin.mp4", "SWAP-demo-voix-temoin.mp4"],
  ["out/swap-demo-muette.mp4", "SWAP-demo-sans-voix.mp4"],
  ["out/swap-demo.mp4", "SWAP-demo.mp4"], // version avec les vraies voix, quand elle existera
];

if (!fs.existsSync(DEPOT)) throw new Error(`dossier introuvable : ${DEPOT}`);
fs.rmSync(dest, { recursive: true, force: true });
for (const s of SOURCES) fs.cpSync(s, path.join(dest, s), { recursive: true });
console.log(`sources -> ${dest}`);
for (const [src, nom] of VIDEOS) {
  if (!fs.existsSync(src)) continue;
  fs.copyFileSync(src, path.join(DEPOT, nom));
  console.log(`${src} -> ${path.join(DEPOT, nom)}`);
}
