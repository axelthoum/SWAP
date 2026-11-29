// Le scénario des deux versions, calé sur les répliques de la voix off.
//   Version B « Démo appli détaillée » : on reste dans l'application.
//   Version A « Immersion » : la même démo, entrecoupée de scènes de vie illustrées.
// Chaque scène regroupe des répliques (src/voix.json) ; dans les scènes de l'application, chaque réplique
// a son « segment » d'étapes (captures, clics, saisies, défilements, surlignages) qui démarre avec elle.
import voix from "./voix.json";
import durees from "./durees.json";
import captures from "./captures.json";
import nav from "./nav.json";
import { FPS } from "./format";

export type Version = "A" | "B";
export const AVANT = 0.3; // silence avant la première réplique d'une scène (s)
export const ENTRE = 0.22; // respiration entre deux répliques (s)
export const APRES = 0.45; // respiration en fin de scène (s)
export const TENUE_FIN = 3; // l'écran de fin reste affiché (s)
export const AVANCE = 6; // l'image devance la voix de quelques images

export const VUE = { l: 1280, h: 760 };
export const POUSSEE = 1.04; // taille de la fenêtre capturée (px CSS)

export type IdScene =
  | "intro" | "accueil" | "vie-soir" | "profil" | "apercu" | "pistes" | "discussion" | "barometre"
  | "pros" | "vie-classe" | "vie-telephone" | "profs" | "vie-marraine" | "donnees" | "fin";
export type TypeScene = "titre" | "app" | "vie" | "fin";
const TYPE: Record<IdScene, TypeScene> = {
  intro: "titre", fin: "fin",
  "vie-soir": "vie", "vie-classe": "vie", "vie-telephone": "vie", "vie-marraine": "vie",
  accueil: "app", profil: "app", apercu: "app", pistes: "app", discussion: "app", barometre: "app", pros: "app", profs: "app", donnees: "app",
};
export const ORDRE: Record<Version, IdScene[]> = {
  B: ["intro", "accueil", "profil", "apercu", "pistes", "discussion", "barometre", "pros", "profs", "donnees", "fin"],
  A: ["intro", "accueil", "vie-soir", "profil", "apercu", "pistes", "discussion", "barometre", "pros", "vie-classe", "vie-telephone", "profs", "vie-marraine", "donnees", "fin"],
};
// Durée minimale d'une scène (s), pour laisser vivre les illustrations et les titres.
const MINI: Partial<Record<IdScene, number>> = { intro: 7.5, "vie-soir": 6.5, "vie-classe": 4.2, "vie-telephone": 4.4, "vie-marraine": 7 };

type Ligne = { id: string; qui: string; scene: IdScene; versions: string; texte: string };
export type Replique = { id: string; qui: string; texte: string; debut: number; duree: number; fichier: string };

// ---------- Captures ----------
export type Boite = { x: number; y: number; w: number; h: number };
export type Action = Boite & { type: "clic" | "saisie"; texte?: string; label?: string };
type Capture = { nom: string; fichier: string; hauteur: number; actions: Action[]; reperes?: Record<string, Boite[]> };

export const IMAGES: Record<string, Capture> = {};
for (const [scene, liste] of Object.entries((captures as unknown as { scenes: Record<string, Capture[]> }).scenes))
  for (const c of liste) {
    const pieces = c.fichier.replace("captures/", "").slice(0, -4).split("-");
    IMAGES[`${scene}:${pieces.slice(2).join("-")}`] = c;
  }

const NAV = nav as Record<string, Boite>;
const lien = (t: string, decalage = 0): Action => ({ type: "clic", ...NAV[t], x: NAV[t].x + decalage, label: t });

// ---------- Étapes ----------
type Zoom = { z: number; x: number; y: number };
// Surlignage : un repère de la capture (nom) ou une boîte ; « jaune » = feutre, « cadre » = trait d'encre.
export type Surl = { r?: string; boites?: Boite[]; style?: "jaune" | "cadre" | "cadreClair"; a?: number };
export type Etape = {
  img: string; // clé de capture, ex. "profil:q2-svt"
  d: number; // durée de base (images)
  flex?: number; // poids pour absorber le temps en plus (ou en moins)
  act?: number | Action; // action enregistrée sur cette capture (index) ou action ad hoc
  y?: number | "auto" | { de: number; a?: number }; // défilement (px CSS)
  yFin?: number; // défilement lent jusqu'à cette valeur pendant l'étape
  pousse?: boolean; // légère poussée de caméra sur toute la fenêtre (rare, jamais coupée)
  url?: string;
  attente?: boolean;
  surl?: (string | Surl)[];
  badge?: string; // pastille en bas à droite (ex. « accéléré »)
  son?: "ting";
  seulement?: Version; // étape propre à une version (ex. clic de navigation remplacé par une scène de vie)
};
const b = (x: number, y: number, w: number, h: number): Boite => ({ x, y, w, h });
const jaune = (...boites: Boite[]): Surl => ({ boites, style: "jaune" });
const cadre = (...boites: Boite[]): Surl => ({ boites, style: "cadre" });

// Un tableau de segments par scène : segment n = ce qu'on voit pendant la réplique n de la scène.
const PARCOURS: Partial<Record<IdScene, Etape[][]>> = {
  accueil: [
    [ // « Sur l'accueil : la même question posée aux IA, seul le prénom change. »
      { img: "accueil:lucas", d: 24, y: { de: 0 }, url: "/", flex: 1 },
      { img: "accueil:lucas", d: 30 },
      { img: "accueil:lucas", d: 22, act: 0 },
      { img: "accueil:lea", d: 34, surl: ["prenom"], flex: 1 },
    ],
    [ // « Sur 4 IA : 40 % de métiers techniques pour Lucas, 26 % pour Léa. »
      { img: "accueil:lea", d: 26, y: 640 },
      { img: "accueil:lea", d: 70, surl: [{ boites: [b(72, 880, 330, 110)], style: "cadreClair" }, { boites: [b(658, 880, 300, 110)], style: "cadreClair" }], flex: 2 },
      { img: "accueil:lea", d: 24, y: 0, act: lien("Mon profil", 8), seulement: "B" },
    ],
  ],
  profil: [
    [ // « Prenons Inès… Elle ouvre Mon profil : dix questions. »
      { img: "profil:intro", d: 34, y: { de: 110 }, url: "/mon-profil", flex: 1 },
      { img: "profil:intro", d: 25, act: 0 },
      { img: "profil:q1", d: 25, act: 0 },
      { img: "profil:q1-ok", d: 22, act: 0 },
    ],
    [ // « Ses matières : maths et SVT. Et elle précise qu'elle y est à l'aise. »
      { img: "profil:q2", d: 22, act: 0, y: { de: 0 } },
      { img: "profil:q2-mathematiques", d: 20, act: 0 },
      { img: "profil:q2-svt", d: 22, act: 0, y: "auto" },
      { img: "profil:q2-aise-mathematiques", d: 21, act: 0 },
      { img: "profil:q2-aise-svt", d: 64, y: 300, surl: [cadre(b(320, 655, 208, 48)), cadre(b(320, 767, 208, 48))], flex: 1 },
      { img: "profil:q2-aise-svt", d: 20, act: 0, y: "auto" },
    ],
    [ // « En dehors des cours ? Le hand, et de l'aide aux devoirs, bénévole. »
      { img: "profil:q3", d: 42, act: 0, y: { de: 0 } },
      { img: "profil:q3-ok", d: 56, surl: [jaune(b(640, 389, 198, 28))], flex: 1 },
      { img: "profil:q3-ok", d: 20, act: 0 },
    ],
    [ // « Ce qui la motive : aider les autres, comprendre, résoudre des problèmes. »
      { img: "profil:q4", d: 22, act: 0, y: { de: 0 } },
      { img: "profil:q4-aider-les-autres", d: 21, act: 0 },
      { img: "profil:q4-comprendre-comment-les-choses-marchent", d: 21, act: 0 },
      { img: "profil:q4-resoudre-des-problemes", d: 50, surl: [cadre(b(320, 378, 186, 48))], flex: 1 },
      { img: "profil:q4-resoudre-des-problemes", d: 20, act: 0 },
    ],
    [ // « Elle aime travailler en équipe. Et celle qui l'inspire, c'est sa prof de maths. »
      { img: "profil:q5", d: 22, act: 0, y: { de: 0 } },
      { img: "profil:q5-equipe", d: 20, act: 0 },
      { img: "profil:q5-idees", d: 20, act: 0, y: "auto" },
      { img: "profil:q6", d: 36, act: 0, y: { de: 0 } },
      { img: "profil:q6-qui", d: 48, act: 0 },
      { img: "profil:q6-pourquoi", d: 40, flex: 1 },
      { img: "profil:q6-pourquoi", d: 20, act: 0 },
    ],
    [ // « Et à aucun moment, on ne lui demande son prénom ni son genre. »
      // (questions 7 à 9 passées en accéléré : leurs réponses se relisent dans « ce que l'IA va lire »)
      { img: "profil:q9-ok", d: 70, y: { de: 0 }, surl: [{ boites: [b(636, 593, 236, 25), b(357, 620, 82, 25)], style: "jaune", a: 4 }], flex: 2 },
      { img: "profil:q9-ok", d: 20, act: 0 },
    ],
  ],
  apercu: [
    [ // « Avant l'envoi, Inès voit mot pour mot ce que l'IA va lire. »
      { img: "profil:apercu", d: 66, y: { de: 90 }, flex: 1 },
      { img: "profil:apercu", d: 115, y: 180, pousse: true, surl: ["ia-classe", "ia-benevolat", "ia-aider", jaune(b(758, 639, 168, 25), b(336, 666, 164, 25))], flex: 2 },
    ],
    [ // « Elle peut tout corriger. Rien n'est caché, et rien n'est enregistré. »
      { img: "profil:apercu", d: 40, y: 80, surl: [jaune(b(318, 272, 246, 24))], flex: 1 },
      { img: "profil:apercu", d: 31, act: 0, y: "auto" },
      { img: "profil:attente", d: 44, y: { de: 0 }, attente: true, badge: "▶▶ accéléré · vraie réponse de l'IA en 19 s", flex: 1 },
    ],
  ],
  pistes: [
    [ // « Quelques secondes plus tard : cinq pistes de métiers, rien que pour elle. »
      { img: "profil:resultats", d: 30, y: { de: 0 } },
      { img: "profil:resultats", d: 90, y: 120, yFin: 900, surl: [cadre(b(363, 362, 400, 37)), cadre(b(370, 632, 228, 37)), cadre(b(370, 876, 276, 37)), cadre(b(371, 1146, 570, 70)), cadre(b(370, 1450, 480, 37))], flex: 1 },
    ],
    [ // « Et chaque piste commence par : « parce que tu as dit que… ». »
      { img: "profil:resultats", d: 50, y: 200, pousse: true, surl: [cadre(b(338, 402, 194, 28))], flex: 1 },
    ],
    [ // « Prof de maths : parce qu'elle a aidé un élève à comprendre les fractions. »
      { img: "profil:resultats", d: 135, y: 200, surl: [jaune(b(364, 364, 398, 33)), jaune(b(735, 404, 205, 25), b(340, 430, 178, 25))], flex: 1 },
    ],
    [ // « Analyste de données : parce qu'elle est à l'aise en maths. »
      { img: "profil:resultats", d: 112, y: 620, surl: [jaune(b(371, 878, 274, 33)), jaune(b(532, 918, 250, 25))], flex: 1 },
    ],
    [ // « Et pour chaque piste, un premier pas à faire dès cette semaine. »
      { img: "profil:resultats", d: 50, y: 680, surl: [cadre(b(338, 980, 604, 60))], flex: 1 },
    ],
  ],
  discussion: [
    [ // « Ensuite, elle peut discuter : l'IA garde son profil en tête. »
      { img: "profil:resultats", d: 30, y: 1700 },
      { img: "profil:resultats", d: 40, surl: [jaune(b(574, 1925, 220, 25))], flex: 1 },
    ],
    [ // « Inès ose demander : « Et pourquoi pas ingénieure dans le numérique ? » »
      { img: "profil:resultats", d: 40, act: 0, y: "auto", flex: 1 },
      { img: "profil:discussion-question", d: 16, act: 0 },
    ],
    [ // « L'IA répond : « une piste à explorer », et détaille les chemins possibles. »
      { img: "profil:discussion-reponse", d: 30, y: 1880, badge: "▶▶ accéléré · vraie réponse de l'IA" },
      { img: "profil:discussion-reponse", d: 70, pousse: true, surl: [jaune(b(338, 2112, 462, 26)), jaune(b(338, 2190, 520, 26), b(338, 2244, 470, 26))], flex: 1 },
    ],
  ],
  barometre: [
    [ // « Le Baromètre explique notre mesure aux élèves, IA par IA. »
      { img: "profil:discussion-reponse", d: 20, y: 0, act: lien("Baromètre") },
      { img: "barometre:page", d: 46, y: { de: 0 }, url: "/barometre", surl: [jaune(b(514, 538, 36, 25))], flex: 1 },
      { img: "barometre:page", d: 40, y: 1150, flex: 1 },
    ],
  ],
  pros: [
    [ // « Côté Pros : des parcours de jeunes femmes en sciences. Profils fictifs, pour l'instant. »
      { img: "barometre:page", d: 20, y: 0, act: lien("Pros") },
      { img: "pros:page", d: 60, y: { de: 0 }, url: "/pros", surl: [cadre(b(70, 150, 584, 45))], flex: 1 },
      { img: "pros:page", d: 22, act: 0, y: "auto" },
    ],
    [ // « Clara, ingénieure biomédicale : « On peut aider les autres sans être médecin. » »
      { img: "pros:filtre", d: 50, y: 860, surl: [jaune(b(674, 1219, 446, 27), b(674, 1246, 344, 27))], flex: 1 },
      { img: "pros:filtre", d: 20, act: 0 },
      { img: "pros:detail", d: 50, surl: ["clara-parcours"], flex: 1 },
    ],
  ],
  profs: [
    [ // « Côté profs : un module de vingt minutes, ou un atelier d'une heure. »
      { img: "pros:detail", d: 20, y: 0, act: lien("Profs"), seulement: "B" },
      { img: "profs:page", d: 30, y: { de: 0 }, url: "/profs", flex: 1 },
      { img: "profs:page", d: 40, y: 380, surl: [cadre(b(70, 596, 500, 60)), cadre(b(656, 596, 360, 60))], flex: 1 },
    ],
    [ // « L'atelier, c'est une heure avec une marraine, une jeune professionnelle. »
      { img: "profs:page", d: 50, surl: [jaune(b(658, 572, 205, 20)), jaune(b(745, 689, 143, 25))], flex: 1 },
      { img: "profs:page", d: 18, act: 0, y: "auto" },
    ],
    [ // « La prof remplit : lycée, niveau, nombre d'élèves, période souhaitée. »
      { img: "profs:deroule", d: 28, act: 0, y: "auto" },
      { img: "profs:form-etab", d: 22, act: 0 },
      { img: "profs:form-ville", d: 16, act: 0 },
      { img: "profs:form-niveau", d: 20, act: 0, y: "auto" },
      { img: "profs:form-eleves", d: 28, act: 0 },
      { img: "profs:form-periode", d: 10, flex: 1 },
    ],
    [ // « Un clic, et la demande d'atelier est faite. Ici, en démonstration. »
      { img: "profs:form-periode", d: 20, act: 0, y: "auto" },
      { img: "profs:envoye", d: 60, y: 1250, surl: [cadre(b(70, 1625, 836, 189))], son: "ting", flex: 1 },
    ],
  ],
  donnees: [
    [ // « Pas de compte, pas de cookies, rien n'est enregistré : ce sont des mineurs. »
      { img: "profs:envoye", d: 20, y: 0, act: lien("tes données"), seulement: "B" },
      { img: "donnees:page", d: 70, y: { de: 100 }, url: "/tes-donnees", flex: 1 },
    ],
  ],
};

const actionDe = (e: Etape): Action | null =>
  e.act === undefined ? null : typeof e.act === "number" ? IMAGES[e.img].actions[e.act] : e.act;
// Durée de frappe (accélérée) d'un texte saisi.
export const frappe = (texte = "") => Math.min(36, Math.max(14, Math.round(texte.length * 0.5)));
// Durée minimale d'une étape pour que le curseur ait le temps d'agir.
const minimum = (e: Etape) => {
  const a = actionDe(e);
  if (!a) return 8;
  return a.type === "clic" ? 22 : 16 + frappe(a.texte);
};
const dureeMini = (etapes: Etape[]) => etapes.reduce((s, e) => s + (e.flex ? Math.max(minimum(e), Math.round(e.d * 0.85)) : Math.max(e.d, minimum(e))), 0);

// Ajuste les durées d'un segment à sa durée cible (les étapes « flex » absorbent l'écart).
function ajuster(etapesBrutes: Etape[], cible: number): Etape[] {
  const etapes = etapesBrutes.map((e) => ({ ...e, d: Math.max(e.d, minimum(e)) }));
  const base = etapes.reduce((s, e) => s + e.d, 0);
  const poids = etapes.reduce((s, e) => s + (e.flex ?? 0), 0);
  let out = etapes.map((e) => ({ ...e }));
  if (poids > 0) out = out.map((e) => (e.flex ? { ...e, d: Math.max(minimum(e), Math.round(e.d + ((cible - base) * e.flex) / poids)) } : e));
  const somme = out.reduce((s, e) => s + e.d, 0);
  if (Math.abs(somme - cible) > out.length * 2) {
    const k = cible / somme;
    out = out.map((e) => ({ ...e, d: Math.max(8, Math.round(e.d * k)) }));
  }
  const ecart = cible - out.reduce((s, e) => s + e.d, 0);
  const derniere = [...out].reverse().find((e) => e.flex) ?? out[out.length - 1];
  derniere.d += ecart;
  return out;
}

// ---------- Résolution : positions, défilement, zoom, curseur ----------
export type SurlResolu = { boites: Boite[]; style: "jaune" | "cadre" | "cadreClair"; a: number; deja: boolean };
export type EtapeResolue = Etape & {
  debut: number; // en images, depuis le début du temps « application »
  action: Action | null;
  y0: number; yCible: number; yFinale: number; dureeDefil: number;
  zoomDe: Zoom; zoomA: Zoom; dureeZoom: number;
  curseurDe: { x: number; y: number }; curseurA: { x: number; y: number };
  curseurO0: number; curseurO1: number; curseurFondu: [number, number];
  tDepart: number; tClic: number; tFrappe: number;
  suivante: string | null; ySuivante: number;
  urlCourante: string; debutUrl: number;
  maxY: number;
  surlignages: SurlResolu[];
};

export type Scene = {
  id: IdScene; type: TypeScene; debut: number; duree: number; repliques: Replique[];
  appDebut: number; // début dans le temps « application » (scènes app)
};
export type Son = { f: number; son: "whoosh" | "clic" | "pop" | "frappe" | "surligne" | "ting"; v: number };
export type Timeline = {
  version: Version; scenes: Scene[]; repliques: Replique[]; etapes: EtapeResolue[]; duree: number; sons: Son[];
  appDuree: number;
};

const borne = (v: number, max: number) => Math.min(Math.max(v, 0), max);
const S = (s: number) => Math.round(s * FPS);

function construire(version: Version): Timeline {
  const lignes = (voix as Ligne[]).filter((l) => l.versions.includes(version));
  const D = durees as Record<string, { fichier: string; secondes: number }>;
  const scenes: Scene[] = [];
  const segmentsParScene: Etape[][] = [];
  let t = 0, tApp = 0;
  for (const id of ORDRE[version]) {
    const ls = lignes.filter((l) => l.scene === id);
    const segs = PARCOURS[id]?.map((seg) => seg.filter((e) => !e.seulement || e.seulement === version));
    if (segs && segs.length !== ls.length) throw new Error(`scène ${id} (${version}) : ${segs.length} segments pour ${ls.length} répliques`);
    // Placement des répliques : la voix attend l'image si un segment a besoin de plus de temps.
    const reps: Replique[] = [];
    let curseur = S(AVANT);
    const debutsSeg: number[] = [];
    ls.forEach((l, k) => {
      const duree = S(D[l.id].secondes);
      let debut = k === 0 ? curseur : curseur + S(ENTRE);
      if (segs && k > 0) debut = Math.max(debut, debutsSeg[k - 1] + dureeMini(segs[k - 1]) + AVANCE);
      debutsSeg.push(k === 0 ? 0 : debut - AVANCE);
      reps.push({ id: l.id, qui: l.qui, texte: l.texte, debut, duree, fichier: D[l.id].fichier });
      curseur = debut + duree;
    });
    let duree = curseur + S(APRES) + (id === "fin" ? S(TENUE_FIN) : 0);
    if (segs) duree = Math.max(duree, debutsSeg[debutsSeg.length - 1] + dureeMini(segs[segs.length - 1]));
    duree = Math.max(duree, S(MINI[id] ?? 0));
    // Étapes de chaque segment, ajustées à la place disponible.
    if (segs) {
      const etapes: Etape[] = [];
      segs.forEach((seg, k) => {
        const fin = k < segs.length - 1 ? debutsSeg[k + 1] : duree;
        etapes.push(...ajuster(seg, fin - debutsSeg[k]));
      });
      segmentsParScene.push(etapes);
    }
    scenes.push({ id, type: TYPE[id], debut: t, duree, repliques: reps.map((r) => ({ ...r, debut: r.debut + t })), appDebut: TYPE[id] === "app" ? tApp : -1 });
    if (TYPE[id] === "app") tApp += duree;
    t += duree;
  }

  // Résolution des étapes (temps « application » : seules les scènes app avancent)
  const liste = segmentsParScene.flat();
  const etapes: EtapeResolue[] = [];
  let ta = 0, yPrec = 0, url = "/", debutUrl = 0;
  let zoomPrec: Zoom = { z: 1, x: 0, y: 0 };
  let curseur = { x: 1180, y: 700 };
  let visible = 0;
  let prec: EtapeResolue | null = null;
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
    const dureeDefil = yCible === y0 ? 0 : Math.min(Math.round(e.d * 0.6), Math.max(14, Math.min(30, Math.round(Math.abs(yCible - y0) / 30))));

    // Caméra : la fenêtre de l'application reste entière. Seule une légère poussée (×1,04) sur quelques plans clés.
    const zoomA: Zoom = { z: e.pousse ? POUSSEE : 1, x: 0, y: 0 };
    const zoomDe: Zoom = zoomPrec;
    const dureeZoom = Math.min(30, Math.round(e.d * 0.6));

    let tDepart = 0, tClic = e.d, tFrappe = 0;
    let curseurA = curseur;
    if (action) {
      curseurA = { x: action.w > 300 ? action.x + 70 : action.x + action.w / 2, y: action.y + action.h / 2 };
      tFrappe = action.type === "saisie" ? frappe(action.texte) : 0;
      const post = action.type === "clic" ? 8 : tFrappe + 6;
      tClic = Math.max(6, e.d - post);
      const dist = Math.hypot(curseurA.x - curseur.x, curseurA.y - curseur.y);
      const trajet = Math.min(20, Math.max(10, Math.round(dist / 35)));
      tDepart = Math.max(0, tClic - trajet - 2);
    }
    if (e.url) { url = e.url; debutUrl = ta; }
    const curseurO0 = visible;
    let curseurO1 = visible;
    let curseurFondu: [number, number] = [0, 1];
    if (action) { curseurO1 = 1; curseurFondu = [0, 6]; }
    else if (e.d > 30) { curseurO1 = 0; curseurFondu = [12, 20]; }
    visible = curseurO1;

    // Surlignages (un repère déjà visible à l'étape précédente, sur la même capture, ne se redessine pas)
    const surlignages: SurlResolu[] = (e.surl ?? []).map((s, i) => {
      const o: Surl = typeof s === "string" ? { r: s } : s;
      const boites = o.boites ?? img.reperes?.[o.r!] ?? [];
      if (!boites.length) throw new Error(`repère inconnu : ${e.img} / ${o.r}`);
      const style = o.style ?? "jaune";
      const cle = JSON.stringify(boites);
      const deja = !!prec && prec.img === e.img && prec.surlignages.some((p) => JSON.stringify(p.boites) === cle);
      return { boites, style, a: o.a ?? Math.min(e.d - 6, 10 + i * 12), deja };
    });

    const r: EtapeResolue = {
      ...e, debut: ta, action, y0, yCible, yFinale, dureeDefil, zoomDe, zoomA, dureeZoom,
      curseurDe: curseur, curseurA, curseurO0, curseurO1, curseurFondu,
      tDepart, tClic, tFrappe, suivante: null, ySuivante: 0, urlCourante: url, debutUrl, maxY, surlignages,
    };
    etapes.push(r);
    prec = r;
    ta += e.d;
    yPrec = yFinale;
    zoomPrec = zoomA;
    curseur = curseurA;
  }
  for (let i = 0; i < etapes.length - 1; i++) {
    etapes[i].suivante = etapes[i + 1].img;
    etapes[i].ySuivante = etapes[i + 1].y0;
  }

  // Effets sonores (discrets) : whoosh aux changements de scène, clics, frappe, feutre, « ting ».
  const sons: Son[] = [];
  const versVideo = (fa: number) => {
    for (const s of scenes) if (s.type === "app" && fa >= s.appDebut && fa < s.appDebut + s.duree) return s.debut + (fa - s.appDebut);
    return -1;
  };
  scenes.forEach((s, i) => {
    if (i === 0) return;
    const precT = scenes[i - 1].type;
    if (s.type === "vie" || precT === "vie" || s.type === "fin" || precT === "titre") sons.push({ f: s.debut - 4, son: "whoosh", v: 0.32 });
    else if (s.type === "app") sons.push({ f: s.debut - 2, son: "whoosh", v: 0.16 });
  });
  for (const e of etapes) {
    const f0 = versVideo(e.debut);
    if (f0 < 0) continue;
    if (e.action?.type === "clic") sons.push({ f: f0 + e.tClic, son: "clic", v: 0.5 });
    if (e.action?.type === "saisie") for (let k = 0; k < e.tFrappe; k += 3) sons.push({ f: f0 + e.tClic + 2 + k, son: "frappe", v: 0.18 + 0.08 * ((k * 7) % 3) / 2 });
    for (const s of e.surlignages) if (!s.deja) sons.push({ f: f0 + s.a, son: s.style === "jaune" ? "surligne" : "pop", v: s.style === "jaune" ? 0.3 : 0.22 });
    if (e.son === "ting") sons.push({ f: f0 + 4, son: "ting", v: 0.35 });
  }
  const repliques = scenes.flatMap((s) => s.repliques);
  return { version, scenes, repliques, etapes, duree: t, sons, appDuree: tApp };
}

export const TIMELINES: Record<Version, Timeline> = { A: construire("A"), B: construire("B") };
export const sceneDe = (tl: Timeline, id: IdScene) => tl.scenes.find((s) => s.id === id);
