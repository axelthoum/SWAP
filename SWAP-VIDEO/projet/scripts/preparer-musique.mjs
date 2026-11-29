// Prépare une musique choisie sur Pixabay : égalise son volume au niveau de la musique de synthèse
// (-19 LUFS environ) pour que l'atténuation sous les voix reste juste, et l'enregistre dans public/sons/musique.mp3.
// Usage : node scripts/preparer-musique.mjs "C:/Users/.../Downloads/morceau-pixabay.mp3"
// Pour revenir à la musique de synthèse : supprimer public/sons/musique.mp3.
import { spawnSync } from "node:child_process";
import fs from "node:fs";

const source = process.argv[2];
if (!source || !fs.existsSync(source)) { console.error("Indiquez le fichier téléchargé : node scripts/preparer-musique.mjs <fichier.mp3>"); process.exit(1); }
const r = spawnSync("npx", ["remotion", "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", `"${source}"`, "-af", "loudnorm=I=-19:TP=-2:LRA=11", "-ar", "48000", "-b:a", "192k", "public/sons/musique.mp3"], { shell: true, encoding: "utf8" });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
console.log("public/sons/musique.mp3 prête : relancez le rendu. Notez le titre et l'auteur du morceau dans le README (section Sons).");
