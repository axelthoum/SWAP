// Fabrique par synthèse (aucun échantillon externe) les effets sonores et la musique de fond provisoire :
//   public/sons/whoosh.wav, clic.wav, pop.wav, frappe.wav, surligne.wav, ting.wav, impact.wav
//   public/sons/musique-synthe.mp3 (100 BPM, do majeur, ~2 min 53, fondu à la fin)
// Ces sons sont créés par ce script : pas de droits d'auteur tiers, pas d'attribution.
// Pour une vraie musique : déposer public/sons/musique.mp3 (prioritaire sur musique-synthe.mp3).
// Usage : node scripts/sons.mjs
import fs from "node:fs";
import { spawnSync } from "node:child_process";

const SR = 48000;
fs.mkdirSync("public/sons", { recursive: true });

// ---------- outils ----------
let graine = 12345;
const alea = () => { graine = (graine * 1103515245 + 12345) & 0x7fffffff; return graine / 0x7fffffff * 2 - 1; };
function ecrireWav(fichier, gauche, droite = gauche) {
  const n = gauche.length, b = Buffer.alloc(44 + n * 4);
  b.write("RIFF", 0); b.writeUInt32LE(36 + n * 4, 4); b.write("WAVE", 8); b.write("fmt ", 12);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, gauche[i])) * 32767), 44 + i * 4);
    b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, droite[i])) * 32767), 46 + i * 4);
  }
  fs.writeFileSync(fichier, b);
}
function normaliser(canaux, crete = 0.89) {
  let m = 0; for (const c of canaux) for (const v of c) m = Math.max(m, Math.abs(v));
  if (m > 0) for (const c of canaux) for (let i = 0; i < c.length; i++) c[i] *= crete / m;
}
// Filtre biquad (RBJ)
function biquad(type, f, q = 0.707) {
  const w = 2 * Math.PI * f / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w);
  let b0, b1, b2, a0, a1, a2;
  if (type === "lp") { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (type === "hp") { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = a; b1 = 0; b2 = -a; } // passe-bande
  a0 = 1 + a; a1 = -2 * c; a2 = 1 - a;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
// passe-bande à fréquence variable (recalculé à chaque échantillon : simple et suffisant ici)
function bandeVariable() {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x, f, q) => {
    const w = 2 * Math.PI * f / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w);
    const y = (a * x - a * x2 + 2 * c * y1 - (1 - a) * y2) / (1 + a);
    x2 = x1; x1 = x; y2 = y1; y1 = y; return y;
  };
}

// ---------- effets ----------
function whoosh() {
  const d = 0.7, n = Math.round(d * SR), L = new Float32Array(n), R = new Float32Array(n), bv = bandeVariable();
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const env = Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 2.2);
    const f = 350 + 2600 * Math.pow(Math.sin(Math.PI * t * 0.9), 1.5);
    const v = bv(alea(), f, 1.4) * env;
    const pan = t; // gauche -> droite
    L[i] = v * Math.cos(pan * Math.PI / 2); R[i] = v * Math.sin(pan * Math.PI / 2);
  }
  normaliser([L, R], 0.7);
  // petit coup grave à l'arrivée, pour que la transition « claque »
  const i0 = Math.round(0.42 * SR); let ph = 0;
  for (let i = 0; i + i0 < n; i++) { const t = i / SR; ph += 2 * Math.PI * (55 + 80 * Math.exp(-t / 0.03)) / SR; const v = 0.45 * Math.sin(ph) * Math.exp(-t / 0.09); L[i0 + i] += v; R[i0 + i] += v; }
  normaliser([L, R], 0.75); return [L, R];
}
function clic() {
  const n = Math.round(0.09 * SR), s = new Float32Array(n), hp = biquad("hp", 1800);
  const coup = (t0, amp, f) => { for (let i = 0; i < 0.012 * SR; i++) { const j = Math.round(t0 * SR) + i; if (j >= n) break; const e = Math.exp(-i / (0.0018 * SR)); s[j] += amp * e * (alea() * 0.6 + Math.sin(2 * Math.PI * f * i / SR)); } };
  coup(0.003, 1, 3200); coup(0.055, 0.55, 2600);
  for (let i = 0; i < n; i++) s[i] = hp(s[i]);
  normaliser([s], 0.55); return [s];
}
function pop() {
  const n = Math.round(0.16 * SR), s = new Float32Array(n);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    const f = 380 + 900 * Math.exp(-t / 0.018);
    ph += 2 * Math.PI * f / SR;
    s[i] = Math.sin(ph) * Math.exp(-t / 0.045) * Math.min(1, t / 0.002);
  }
  normaliser([s], 0.6); return [s];
}
function frappe() {
  const n = Math.round(0.05 * SR), s = new Float32Array(n), bp = biquad("bp", 3800, 1.2);
  for (let i = 0; i < n; i++) s[i] = bp(alea()) * Math.exp(-i / (0.006 * SR));
  normaliser([s], 0.4); return [s];
}
function surligne() {
  const d = 0.38, n = Math.round(d * SR), s = new Float32Array(n), bv = bandeVariable();
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const env = Math.sin(Math.PI * Math.min(1, t * 1.05)) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 38 * t * d));
    s[i] = bv(alea(), 2200 + 1400 * t, 2.2) * env;
  }
  normaliser([s], 0.45); return [s];
}
function ting() {
  const n = Math.round(1.1 * SR), L = new Float32Array(n), R = new Float32Array(n);
  const note = (t0, f, amp) => {
    for (let i = Math.round(t0 * SR); i < n; i++) {
      const t = i / SR - t0;
      const e = Math.exp(-t / 0.35) * Math.min(1, t / 0.003);
      const v = amp * e * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 2.76 * t) * Math.exp(-t / 0.08));
      L[i] += v; R[i] += v;
    }
  };
  note(0, 1318.5, 0.8); note(0.11, 1975.5, 0.7);
  normaliser([L, R], 0.5); return [L, R];
}

// Impact : coup sourd grave + souffle bref (titres, révélation des pistes).
function impact() {
  const n = Math.round(0.9 * SR), L = new Float32Array(n), R = new Float32Array(n), lp = biquad("lp", 1800);
  let ph = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += 2 * Math.PI * (42 + 90 * Math.exp(-t / 0.05)) / SR;
    const sub = Math.sin(ph) * Math.exp(-t / 0.28);
    const souffle = lp(alea()) * Math.exp(-t / 0.06) * 0.6;
    L[i] = sub + souffle; R[i] = sub + souffle * 0.8;
  }
  normaliser([L, R], 0.8); return [L, R];
}

// (Musique légère de la première version, 100 BPM : entraînante sans fatiguer, sous la voix.)
// ---------- musique ----------
function musique() {
  const BPM = 100, temps = 60 / BPM, mesure = 4 * temps, MESURES = 72;
  const n = Math.round((MESURES * mesure + 3) * SR);
  const L = new Float32Array(n), R = new Float32Array(n);
  const ajoute = (i, v, pan = 0) => { if (i >= 0 && i < n) { L[i] += v * (1 - pan) ; R[i] += v * (1 + pan); } };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
  // do – sol – la mineur – fa (I–V–vi–IV)
  const ACCORDS = [[60, 64, 67], [55, 59, 62], [57, 60, 64], [53, 57, 60]];
  const BASSES = [36, 43, 45, 41];
  // sections : intro 4, couplet 12, refrain 16, pause 4, couplet 12, refrain 16, fin 8 = 72
  const section = (m) => m < 4 ? "intro" : m < 16 ? "couplet" : m < 32 ? "refrain" : m < 36 ? "pause" : m < 48 ? "couplet" : m < 64 ? "refrain" : "fin";

  const kick = (t0, amp) => { const i0 = Math.round(t0 * SR); let ph = 0; for (let i = 0; i < 0.35 * SR; i++) { const t = i / SR; ph += 2 * Math.PI * (48 + 110 * Math.exp(-t / 0.03)) / SR; ajoute(i0 + i, amp * Math.sin(ph) * Math.exp(-t / 0.16)); } };
  const clap = (t0, amp) => { const i0 = Math.round(t0 * SR), bp = biquad("bp", 1500, 0.9); for (let i = 0; i < 0.25 * SR; i++) { const t = i / SR; const e = (t < 0.02 ? (Math.floor(t / 0.007) % 2 ? 0.6 : 1) : 1) * Math.exp(-t / 0.07); ajoute(i0 + i, amp * bp(alea()) * e, 0.1); } };
  const hat = (t0, amp, pan) => { const i0 = Math.round(t0 * SR), hp = biquad("hp", 7000, 0.8); for (let i = 0; i < 0.06 * SR; i++) { const t = i / SR; ajoute(i0 + i, amp * hp(alea()) * Math.exp(-t / 0.018), pan); } };
  const shaker = (t0, amp) => { const i0 = Math.round(t0 * SR), bp = biquad("bp", 5500, 1.5); for (let i = 0; i < 0.09 * SR; i++) { const t = i / SR; ajoute(i0 + i, amp * bp(alea()) * Math.sin(Math.PI * Math.min(1, t / 0.09)), -0.3); } };
  const basse = (t0, d, m, amp) => { const i0 = Math.round(t0 * SR), f = hz(m), lp = biquad("lp", 420); for (let i = 0; i < d * SR; i++) { const t = i / SR; const e = Math.min(1, t / 0.005) * Math.exp(-t / 0.5) * Math.min(1, (d - t) / 0.02); const ph = 2 * Math.PI * f * t; ajoute(i0 + i, amp * lp(Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.25 * (2 * ((f * t) % 1) - 1)) * e); } };
  // « marimba » : partiels 1 et 4, attaque nette
  const pluck = (t0, m, amp, pan) => { const i0 = Math.round(t0 * SR), f = hz(m); for (let i = 0; i < 0.9 * SR; i++) { const t = i / SR; const e = Math.min(1, t / 0.002); const v = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.28) + 0.3 * Math.sin(2 * Math.PI * f * 4 * t) * Math.exp(-t / 0.04) + 0.12 * Math.sin(2 * Math.PI * f * 2 * t) * Math.exp(-t / 0.12); ajoute(i0 + i, amp * e * v, pan); } };
  const pad = (t0, d, notes, amp) => { const i0 = Math.round(t0 * SR), lp = biquad("lp", 1400, 0.6); for (let i = 0; i < d * SR; i++) { const t = i / SR; const e = Math.min(1, t / 0.6) * Math.min(1, (d - t) / 0.5); let v = 0; for (const m of notes) { const f = hz(m); v += (2 * ((f * t) % 1) - 1) + (2 * ((f * 1.004 * t + 0.3) % 1) - 1); } ajoute(i0 + i, amp * lp(v / notes.length) * e, 0); } };

  const ARP = [0, 1, 2, 1, 0, 2, 1, 2]; // indices de notes de l'accord, en croches
  for (let m = 0; m < MESURES; m++) {
    const t0 = m * mesure, sec = section(m), a = ACCORDS[m % 4], b = BASSES[m % 4];
    const plein = sec === "refrain", rythme = sec === "couplet" || plein || sec === "fin";
    const finale = sec === "fin" ? Math.max(0, 1 - (m - 64) / 8) : 1;
    pad(t0, mesure + 0.05, a.map((x) => x - 12), (sec === "pause" ? 0.22 : 0.14) * finale);
    for (let k = 0; k < 8; k++) {
      const oct = plein && k % 4 === 3 ? 12 : 0;
      pluck(t0 + k * temps / 2, a[ARP[k]] + 12 + oct, (k % 2 ? 0.16 : 0.22) * (sec === "intro" ? 0.8 : 1) * finale, k % 2 ? 0.35 : -0.35);
    }
    if (rythme) {
      for (const k of [0, 2]) kick(t0 + k * temps, 0.55 * finale);
      if (plein) kick(t0 + 2.5 * temps, 0.35);
      for (const k of [1, 3]) if (plein || sec === "fin") clap(t0 + k * temps, 0.22 * finale);
      for (let k = 0; k < 8; k++) hat(t0 + k * temps / 2, (k % 2 ? 0.11 : 0.05) * finale, 0.3);
      if (plein) for (let k = 0; k < 16; k += 2) shaker(t0 + (k + 1) * temps / 4, 0.05);
      for (const [p, d] of [[0, 0.7], [1.5, 0.45], [2, 0.7], [3.5, 0.45]]) basse(t0 + p * temps, d * temps * 1.6, b, 0.32 * finale);
    }
  }
  // écho stéréo (croche pointée) + petite réverbération (peignes)
  const ret = Math.round(temps * 0.75 * SR);
  for (let i = ret; i < n; i++) { L[i] += 0.22 * R[i - ret]; R[i] += 0.22 * L[i - ret]; }
  for (const c of [L, R]) {
    const copie = Float32Array.from(c);
    for (const [d, g] of [[1557, 0.5], [1617, 0.48], [1491, 0.46], [1422, 0.44]]) {
      const buf = new Float32Array(n); const dd = Math.round(d * SR / 44100) + (c === R ? 23 : 0);
      for (let i = dd; i < n; i++) buf[i] = copie[i - dd] + g * buf[i - dd];
      for (let i = 0; i < n; i++) c[i] += 0.035 * buf[i];
    }
  }
  // fondu de fin
  const fin = Math.round(MESURES * mesure * SR);
  for (let i = fin; i < n; i++) { const g = Math.max(0, 1 - (i - fin) / (3 * SR)); L[i] *= g; R[i] *= g; }
  normaliser([L, R], 0.8);
  return [L, R];
}

const effets = { whoosh, clic, pop, frappe, surligne, ting, impact };
for (const [nom, f] of Object.entries(effets)) { ecrireWav(`public/sons/${nom}.wav`, ...f()); console.log(`public/sons/${nom}.wav`); }
console.log("musique… (quelques secondes)");
ecrireWav("public/sons/musique-synthe.wav", ...musique());
const r = spawnSync("npx", ["remotion", "ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", "public/sons/musique-synthe.wav", "-b:a", "160k", "public/sons/musique-synthe.mp3"], { shell: true, encoding: "utf8" });
if (r.status === 0) { fs.unlinkSync("public/sons/musique-synthe.wav"); console.log("public/sons/musique-synthe.mp3"); }
else console.error("conversion mp3 impossible, la musique reste en WAV :", r.stderr);
