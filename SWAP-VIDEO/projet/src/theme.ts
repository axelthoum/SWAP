import { loadFont as chargerBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as chargerAtkinson } from "@remotion/google-fonts/AtkinsonHyperlegibleNext";
import { loadFont as chargerMono } from "@remotion/google-fonts/AtkinsonHyperlegibleMono";
import { Easing } from "remotion";

// Mêmes polices et mêmes couleurs que l'application en ligne.
export const POLICE_TITRE = chargerBricolage("normal", { weights: ["700", "800"], subsets: ["latin"] }).fontFamily;
export const POLICE_TEXTE = chargerAtkinson("normal", { weights: ["400", "700"], subsets: ["latin"] }).fontFamily;
export const POLICE_MONO = chargerMono("normal", { weights: ["400"], subsets: ["latin"] }).fontFamily;

export const C = {
  papier: "#F4F1EA",
  papierFonce: "#EAE5DA",
  carte: "#FFFDF8",
  encre: "#141414",
  encreDouce: "#45413A",
  jaune: "#FFD60A",
  filet: "#D8D2C4",
};

export { FPS, L, H } from "./format";

// Courbe de sortie de l'application (--ease-sortie).
export const sortie = Easing.bezier(0.22, 1, 0.36, 1);
export const douce = Easing.bezier(0.45, 0, 0.2, 1);

// ---------- Mise en page (marges de sécurité : 96 px sur les côtés, 54 px en haut et en bas) ----------
export const MARGE = 96;
// Fenêtre de l'application (et cadre des scènes de vie), à droite.
export const VL = 1300; // largeur affichée de la page (px vidéo) : la page entière, toujours
export const BARRE = 50;
export const BORD = 3;
export const CADRE = { x: 1920 - 80 - (VL + 2 * BORD), y: 56, l: VL + 2 * BORD, h: Math.round((760 * VL) / 1280) + BARRE + 2 * BORD };
// Colonne de gauche (titres de chapitre).
export const COLONNE = { x: MARGE, l: CADRE.x - MARGE - 60 };
// Bandeau des sous-titres, en bas.
export const SOUS_TITRES = { bas: 1080 - 50, largeur: 1500 };
