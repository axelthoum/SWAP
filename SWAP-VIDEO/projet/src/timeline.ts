// Le scénario : scènes (calées sur la voix off) et étapes du parcours dans l'application.
import voix from "./voix.json";
import durees from "./durees.json";
import captures from "./captures.json";
import nav from "./nav.json";
import { FPS } from "./theme";

export const AVANT = 0.35; // silence avant la voix, en secondes
export const APRES = 0.6; // respiration après la voix
export const TENUE_FIN = 2.5; // l'image de fin reste à l'écran

export const VUE = { l: 1280, h: 760 }; // taille de la fenêtre capturée (px CSS)

export type IdScene = "intro" | "accueil" | "profil" | "apercu" | "pistes" | "barometre" | "pros" | "profs" | "donnees" | "fin";
export type Scene = { id: IdScene; debut: number; duree: number; texte: string; qui: string; audio: string; audioDebut: number };

type Durees = Record<string, { fichier: string; secondes: number }>;

export const SCENES: Scene[] = (() => {
  let t = 0;
  return (voix as { id: IdScene; voix: string; texte: string }[]).map((v) => {
    const d = (durees as Durees)[v.id];
    const duree = Math.ceil((d.secondes + AVANT + APRES + (v.id === "fin" ? TENUE_FIN : 0)) * FPS);
    const s: Scene = { id: v.id, debut: t, duree, texte: v.texte, qui: v.voix, audio: d.fichier, audioDebut: t + Math.round(AVANT * FPS) };
    t += duree;
    return s;
  });
})();
export const DUREE_TOTALE = SCENES.reduce((s, x) => s + x.duree, 0);
export const scene = (id: IdScene) => SCENES.find((s) => s.id === id)!;

// ---------- Captures ----------
export type Boite = { x: number; y: number; w: number; h: number };
export type Action = Boite & { type: "clic" | "saisie"; texte?: string; label?: string };
type Capture = { nom: string; fichier: string; hauteur: number; actions: Action[] };

export const IMAGES: Record<string, Capture> = {};
for (const liste of Object.values((captures as { scenes: Record<string, Capture[]> }).scenes))
  for (const c of liste) IMAGES[c.fichier.replace("captures/", "").slice(0, -4).split("-").slice(0, 2).join("-")] = c;

const NAV = nav as Record<string, Boite>;
const lien = (t: string, decalage = 0): Action => ({ type: "clic", ...NAV[t], x: NAV[t].x + decalage, label: t });

// ---------- Étapes ----------
type Zoom = { z: number; x: number; y: number };
export type Etape = {
  img: string; // clé de capture, ex. "profil-03"
  d: number; // durée de base (images)
  flex?: number; // poids pour absorber le temps en plus (ou en moins)
  act?: number | Action; // action enregistrée sur cette capture (index) ou action ad hoc
  y?: number | "auto" | { de: number; a?: number }; // défilement (px CSS)
  yFin?: number; // défilement lent jusqu'à cette valeur pendant l'étape
  zoom?: Zoom;
  url?: string;
  attente?: boolean;
};

const PARCOURS: Partial<Record<IdScene, Etape[]>> = {
  accueil: [
    { img: "accueil-00", d: 36, y: { de: 0 }, url: "/", flex: 1 },
    { img: "accueil-00", d: 40, act: 0, zoom: { z: 1.45, x: 988, y: 365 } },
    { img: "accueil-01", d: 45, zoom: { z: 1.45, x: 988, y: 365 }, flex: 1 },
    { img: "accueil-01", d: 55, y: 560, flex: 1 },
    { img: "accueil-01", d: 60, zoom: { z: 1.35, x: 470, y: 905 }, flex: 2 },
    { img: "accueil-01", d: 32, y: 0, act: lien("Mon profil", 8) },
  ],
  profil: [
    { img: "profil-00", d: 50, y: { de: 0 }, url: "/mon-profil", zoom: { z: 1.3, x: 640, y: 300 }, flex: 1 },
    { img: "profil-00", d: 24, act: 0 },
    { img: "profil-01", d: 20, act: 0 },
    { img: "profil-02", d: 16, act: 0 },
    { img: "profil-03", d: 20, act: 0, y: { de: 0 } },
    { img: "profil-04", d: 13, act: 0 },
    { img: "profil-05", d: 13, act: 0 },
    { img: "profil-06", d: 16, act: 0, y: "auto" },
    { img: "profil-07", d: 13, act: 0, y: "auto" },
    { img: "profil-08", d: 16, act: 0, y: "auto" },
    { img: "profil-09", d: 30, act: 0, y: { de: 0 } },
    { img: "profil-10", d: 14, act: 0 },
    { img: "profil-11", d: 18, act: 0, y: { de: 0 } },
    { img: "profil-12", d: 12, act: 0 },
    { img: "profil-13", d: 12, act: 0 },
    { img: "profil-14", d: 15, act: 0 },
    { img: "profil-15", d: 18, act: 0, y: { de: 0 } },
    { img: "profil-16", d: 13, act: 0, y: "auto" },
    { img: "profil-17", d: 12, act: 0, y: "auto" },
    { img: "profil-18", d: 12, act: 0, y: "auto" },
    { img: "profil-19", d: 15, act: 0, y: "auto" },
    { img: "profil-20", d: 26, act: 0, y: { de: 0 } },
    { img: "profil-21", d: 30, act: 0 },
    { img: "profil-22", d: 50, zoom: { z: 1.5, x: 640, y: 655 }, flex: 2 },
  ],
  apercu: [
    { img: "profil-24", d: 8, y: { de: 0 } },
    { img: "profil-27", d: 8, y: { de: 0 } },
    { img: "profil-29", d: 20, act: 0, y: { de: 0 } },
    { img: "profil-30", d: 70, y: { de: 0 }, zoom: { z: 1.35, x: 640, y: 250 }, flex: 1 },
    { img: "profil-30", d: 70, y: 150, zoom: { z: 1.2, x: 640, y: 560 }, flex: 2 },
    { img: "profil-30", d: 32, act: 0, y: "auto" },
    { img: "profil-31", d: 54, y: { de: 0 }, attente: true, flex: 1 },
  ],
  pistes: [
    { img: "profil-32", d: 40, y: { de: 0 }, flex: 1 },
    { img: "profil-32", d: 60, zoom: { z: 1.55, x: 640, y: 470 }, flex: 1 },
    { img: "profil-32", d: 110, y: 220, yFin: 1250, flex: 3 },
    { img: "profil-32", d: 46, act: 0, y: "auto" },
    { img: "profil-33", d: 20, act: 0, y: "auto" },
    { img: "profil-34", d: 98, y: 1920, zoom: { z: 1.25, x: 640, y: 2240 }, flex: 2 },
  ],
  barometre: [
    { img: "profil-34", d: 30, y: 0, act: lien("Baromètre") },
    { img: "barometre-00", d: 40, y: { de: 0 }, url: "/barometre", flex: 1 },
    { img: "barometre-00", d: 64, y: 330, zoom: { z: 1.1, x: 640, y: 555 }, flex: 2 },
    { img: "barometre-00", d: 80, y: 1080, flex: 2 },
    { img: "barometre-00", d: 70, y: 1080, yFin: 1800, flex: 2 },
  ],
  pros: [
    { img: "barometre-00", d: 30, y: 0, act: lien("Pros") },
    { img: "pros-00", d: 80, y: { de: 0 }, url: "/pros", zoom: { z: 1.35, x: 470, y: 230 }, flex: 2 },
    { img: "pros-00", d: 50, y: 160, flex: 1 },
    { img: "pros-00", d: 30, act: 0, y: "auto" },
    { img: "pros-01", d: 40, act: 0, y: "auto" },
    { img: "pros-02", d: 129, zoom: { z: 1.3, x: 340, y: 1000 }, flex: 3 },
  ],
  profs: [
    { img: "pros-02", d: 28, y: 0, act: lien("Profs") },
    { img: "profs-00", d: 30, y: { de: 0 }, url: "/profs", flex: 1 },
    { img: "profs-00", d: 44, y: 420, act: 0 },
    { img: "profs-01", d: 40, zoom: { z: 1.2, x: 360, y: 880 }, flex: 2 },
    { img: "profs-01", d: 34, act: 0, y: "auto" },
    { img: "profs-02", d: 24, act: 0 },
    { img: "profs-03", d: 26, act: 0, y: "auto" },
    { img: "profs-04", d: 40, y: 1000, flex: 1 },
  ],
  donnees: [
    { img: "profs-04", d: 30, y: 0, act: lien("tes données") },
    { img: "donnees-00", d: 110, y: { de: 0 }, url: "/tes-donnees", zoom: { z: 1.4, x: 640, y: 300 }, flex: 2 },
    { img: "donnees-00", d: 69, y: 260, flex: 1 },
  ],
};

const actionDe = (e: Etape): Action | null =>
  e.act === undefined ? null : typeof e.act === "number" ? IMAGES[e.img].actions[e.act] : e.act;
// Durée de frappe (accélérée) d'un texte saisi.
export const frappe = (texte = "") => Math.min(20, Math.max(8, Math.round(texte.length * 0.4)));
// Durée minimale d'une étape pour que le curseur ait le temps d'agir.
const minimum = (e: Etape) => {
  const a = actionDe(e);
  if (!a) return 8;
  return a.type === "clic" ? 14 : 12 + frappe(a.texte);
};

// Ajuste les durées d'une scène à la durée de sa voix (les étapes « flex » absorbent l'écart).
function ajuster(etapesBrutes: Etape[], cible: number): Etape[] {
  const etapes = etapesBrutes.map((e) => ({ ...e, d: Math.max(e.d, minimum(e)) }));
  const base = etapes.reduce((s, e) => s + e.d, 0);
  let ecart = cible - base;
  const poids = etapes.reduce((s, e) => s + (e.flex ?? 0), 0);
  let out = etapes.map((e) => ({ ...e }));
  if (poids > 0) {
    out = out.map((e) => {
      if (!e.flex) return e;
      const nd = Math.max(10, Math.round(e.d + (ecart * e.flex) / poids));
      return { ...e, d: nd };
    });
  }
  // reste (arrondis ou flex insuffisant) : mise à l'échelle douce, puis correction sur la dernière étape flex
  const somme = out.reduce((s, e) => s + e.d, 0);
  if (Math.abs(somme - cible) > out.length * 2) {
    const k = cible / somme;
    out = out.map((e) => ({ ...e, d: Math.max(8, Math.round(e.d * k)) }));
  }
  ecart = cible - out.reduce((s, e) => s + e.d, 0);
  const derniere = [...out].reverse().find((e) => e.flex) ?? out[out.length - 1];
  derniere.d += ecart;
  return out;
}

// ---------- Résolution : positions, défilement, zoom, curseur ----------
export type EtapeResolue = Etape & {
  debut: number; // en images, depuis le début du navigateur
  action: Action | null;
  y0: number; yCible: number; yFinale: number; dureeDefil: number;
  zoomDe: Zoom; zoomA: Zoom; dureeZoom: number;
  curseurDe: { x: number; y: number }; curseurA: { x: number; y: number };
  curseurO0: number; curseurO1: number; curseurFondu: [number, number];
  tDepart: number; tClic: number; tFrappe: number;
  suivante: string | null; ySuivante: number;
  urlCourante: string;
  maxY: number;
};

export const DEBUT_NAVIGATEUR = scene("accueil").debut;
export const FIN_NAVIGATEUR = scene("fin").debut;

const borne = (v: number, max: number) => Math.min(Math.max(v, 0), max);

export const ETAPES: EtapeResolue[] = (() => {
  const liste: Etape[] = [];
  for (const s of SCENES) {
    const p = PARCOURS[s.id];
    if (p) liste.push(...ajuster(p, s.duree));
  }
  const out: EtapeResolue[] = [];
  let t = 0;
  let yPrec = 0;
  let zoomPrec: Zoom = { z: 1, x: 640, y: 380 };
  let curseur = { x: 1180, y: 700 };
  let visible = 0; // le curseur apparaît à la première action, disparaît quand il ne sert plus
  let url = "/";
  for (const e of liste) {
    const img = IMAGES[e.img];
    if (!img) throw new Error(`capture inconnue : ${e.img}`);
    const maxY = Math.max(0, img.hauteur - VUE.h);
    const action = actionDe(e);
    const y0 = typeof e.y === "object" ? borne(e.y.de, maxY) : borne(yPrec, maxY);
    let yCible = y0;
    if (typeof e.y === "number") yCible = borne(e.y, maxY);
    else if (e.y === "auto" && action) yCible = borne(action.y + action.h / 2 - VUE.h * 0.55, maxY);
    else if (typeof e.y === "object" && e.y.a !== undefined) yCible = borne(e.y.a, maxY);
    const yFinale = e.yFin !== undefined ? borne(e.yFin, maxY) : yCible;
    const dureeDefil = yCible === y0 ? 0 : Math.min(20, Math.round(e.d * 0.45));

    const zoomA: Zoom = e.zoom ?? { z: 1, x: zoomPrec.x, y: zoomPrec.y };
    const zoomDe: Zoom = zoomPrec.z === 1 ? { z: 1, x: zoomA.x, y: zoomA.y } : zoomPrec;
    const dureeZoom = Math.min(26, Math.round(e.d * 0.5));

    let tDepart = 0, tClic = e.d, tFrappe = 0;
    let curseurA = curseur;
    if (action) {
      curseurA = { x: action.w > 300 ? action.x + 70 : action.x + action.w / 2, y: action.y + action.h / 2 };
      tFrappe = action.type === "saisie" ? frappe(action.texte) : 0;
      const post = action.type === "clic" ? 6 : tFrappe + 4;
      tClic = Math.max(6, e.d - post);
      const dist = Math.hypot(curseurA.x - curseur.x, curseurA.y - curseur.y);
      const trajet = Math.min(16, Math.max(8, Math.round(dist / 45)));
      tDepart = Math.max(0, tClic - trajet - 2);
    }
    if (e.url) url = e.url;
    const curseurO0 = visible;
    let curseurO1 = visible;
    let curseurFondu: [number, number] = [0, 1];
    if (action) { curseurO1 = 1; curseurFondu = [0, 6]; }
    else if (e.d > 30) { curseurO1 = 0; curseurFondu = [15, 25]; }
    visible = curseurO1;
    out.push({
      ...e, debut: t, action, y0, yCible, yFinale, dureeDefil, zoomDe, zoomA, dureeZoom,
      curseurDe: curseur, curseurA, curseurO0, curseurO1, curseurFondu,
      tDepart, tClic, tFrappe, suivante: null, ySuivante: 0, urlCourante: url, maxY,
    });
    t += e.d;
    yPrec = yFinale;
    zoomPrec = zoomA;
    curseur = curseurA;
  }
  for (let i = 0; i < out.length - 1; i++) {
    out[i].suivante = out[i + 1].img;
    out[i].ySuivante = out[i + 1].y0;
  }
  return out;
})();
