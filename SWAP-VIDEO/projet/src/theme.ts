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

export const FPS = 30;
export const L = 1920;
export const H = 1080;

// Courbe de sortie de l'application (--ease-sortie).
export const sortie = Easing.bezier(0.22, 1, 0.36, 1);
export const douce = Easing.bezier(0.45, 0, 0.2, 1);
