import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { C, POLICE_MONO, POLICE_TEXTE, douce, sortie } from "./theme";
import { DEBUT_NAVIGATEUR, ETAPES, EtapeResolue, FIN_NAVIGATEUR, IMAGES, VUE } from "./timeline";

// Géométrie du cadre à l'écran (1920 × 1080).
export const VL = 1300; // largeur affichée de la fenêtre
export const SC = VL / VUE.l; // px CSS -> px vidéo
export const VH = Math.round(VUE.h * SC);
const BARRE = 50;
const BORD = 3;
export const CADRE = { x: 1920 - 64 - VL - 2 * BORD, y: Math.round((1080 - (VH + BARRE + 2 * BORD)) / 2), l: VL + 2 * BORD, h: VH + BARRE + 2 * BORD };

const etapeA = (f: number): EtapeResolue => {
  let e = ETAPES[0];
  for (const x of ETAPES) if (x.debut <= f) e = x; else break;
  return e;
};

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const ENTREE = 14; // le navigateur commence à glisser pendant la sortie de l'intro

function defilement(e: EtapeResolue, t: number) {
  if (t < e.dureeDefil) return lerp(e.y0, e.yCible, douce(Math.min(1, t / e.dureeDefil)));
  if (e.yFinale !== e.yCible) {
    const p = interpolate(t, [e.dureeDefil, e.d], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    return lerp(e.yCible, e.yFinale, douce(p));
  }
  return e.yCible;
}

function zoomA(e: EtapeResolue, t: number) {
  const p = douce(Math.min(1, e.dureeZoom ? t / e.dureeZoom : 1));
  return { z: lerp(e.zoomDe.z, e.zoomA.z, p), x: lerp(e.zoomDe.x, e.zoomA.x, p), y: lerp(e.zoomDe.y, e.zoomA.y, p) };
}

// Transformation de zoom : le point visé glisse vers le centre, sans jamais montrer de vide.
function transformation(z: number, fx: number, fy: number, Y: number) {
  if (z <= 1.0001) return { tx: 0, ty: 0, z: 1 };
  const px = fx * SC, py = (fy - Y) * SC;
  const k = Math.min(1, (z - 1) / 0.4) * 0.85;
  const qx = px + (VL / 2 - px) * k, qy = py + (VH / 2 - py) * k;
  let tx = qx - px * z, ty = qy - py * z;
  tx = Math.min(0, Math.max(VL - VL * z, tx));
  ty = Math.min(0, Math.max(VH - VH * z, ty));
  return { tx, ty, z };
}

const Page: React.FC<{ cle: string; y: number; style?: React.CSSProperties }> = ({ cle, y, style }) => {
  const img = IMAGES[cle];
  const yy = Math.min(Math.max(0, y), Math.max(0, img.hauteur - VUE.h));
  return (
    <Img
      src={staticFile(img.fichier)}
      style={{ position: "absolute", left: 0, top: -yy * SC, width: VL, height: img.hauteur * SC, ...style }}
    />
  );
};

const Curseur: React.FC<{ x: number; y: number; appui: number; o: number }> = ({ x, y, appui, o }) => (
  <svg
    width={34}
    height={34}
    viewBox="0 0 24 24"
    style={{ position: "absolute", left: x - 6, top: y - 3, opacity: o, transform: `scale(${1 - 0.15 * appui})`, transformOrigin: "6px 3px", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.35))" }}
  >
    <path d="M5.5 3.2 L5.5 19.6 L9.6 15.6 L12.4 21.6 L15.1 20.4 L12.3 14.5 L18 14.5 Z" fill={C.encre} stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

const Onde: React.FC<{ x: number; y: number; p: number }> = ({ x, y, p }) => {
  if (p <= 0 || p >= 1) return null;
  const r = 6 + 22 * sortie(p);
  return (
    <div
      style={{
        position: "absolute", left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: "50%",
        background: C.jaune, opacity: 0.55 * (1 - p), border: `3px solid ${C.encre}`, boxSizing: "border-box",
      }}
    />
  );
};

// Barre de progression de l'attente, accélérée (la vraie réponse a pris 15 s).
const Attente: React.FC<{ p: number }> = ({ p }) => (
  <>
    <div style={{ position: "absolute", left: 320 * SC, top: 355 * SC, width: 640 * SC * Math.max(0.02, p), height: 8 * SC, background: C.encre, borderRadius: 99 }} />
    <div style={{ position: "absolute", left: 316 * SC, top: 368 * SC, width: 80 * SC, height: 26 * SC, background: C.papier }} />
    <div style={{ position: "absolute", left: 320 * SC, top: 371 * SC, fontFamily: POLICE_MONO, fontSize: 14 * SC, color: C.encreDouce, letterSpacing: "0.08em" }}>
      {Math.max(1, Math.round(15 * p))} s
    </div>
  </>
);

export const Navigateur: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const f = frame - DEBUT_NAVIGATEUR;
  if (frame < DEBUT_NAVIGATEUR - ENTREE || frame > FIN_NAVIGATEUR + 30) return null;

  const e = etapeA(Math.max(0, Math.min(f, ETAPES[ETAPES.length - 1].debut + ETAPES[ETAPES.length - 1].d - 1)));
  const t = f - e.debut;
  const Y = defilement(e, t);
  const zm = zoomA(e, t);
  const tr = transformation(zm.z, zm.x, zm.y, Y);

  // Curseur
  let cx = e.curseurDe.x, cy = e.curseurDe.y;
  if (e.action) {
    const p = interpolate(t, [e.tDepart, e.tClic], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.3, 0, 0.2, 1) });
    cx = lerp(e.curseurDe.x, e.curseurA.x, p);
    cy = lerp(e.curseurDe.y, e.curseurA.y, p);
  }
  const appui = e.action ? interpolate(t, [e.tClic - 2, e.tClic, e.tClic + 4], [0, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;
  const onde = e.action ? (t - e.tClic) / 14 : -1;

  // Page suivante : fondu (clic) ou révélation de gauche à droite (saisie)
  let suivante: React.ReactNode = null;
  if (e.action && e.suivante && t >= e.tClic) {
    if (e.action.type === "clic") {
      const o = interpolate(t, [e.tClic + 1, e.tClic + 5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      suivante = <Page cle={e.suivante} y={e.ySuivante} style={{ opacity: o }} />;
    } else {
      const a = e.action;
      const p = interpolate(t, [e.tClic + 2, e.tClic + 2 + e.tFrappe], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      const haut = (a.y - Y) * SC, gauche = a.x * SC;
      // largeur approximative du texte tapé (police 17 px) : la révélation s'arrête au bout du texte
      const largeur = Math.min(a.w - 20, 18 + (a.texte ?? "").length * 8.9);
      const bord = a.x + 16 + (largeur - 16) * p;
      const droite = VL - bord * SC;
      suivante = (
        <>
          {/* le champ se vide (plus de texte d'exemple), puis le texte s'écrit de gauche à droite */}
          <div style={{ position: "absolute", left: (a.x + 2) * SC, top: haut + 2 * SC, width: (a.w - 4) * SC, height: (a.h - 4) * SC, background: C.carte, borderRadius: 3 }} />
          {/* inset() se mesure dans la boîte de l'image (pleine page), pas dans la fenêtre */}
          <Page
            cle={e.suivante}
            y={Y}
            style={{ clipPath: `inset(${(a.y + 3) * SC}px ${Math.max(0, droite)}px ${(IMAGES[e.suivante].hauteur - a.y - a.h + 3) * SC}px ${gauche + 3 * SC}px)` }}
          />
          {p > 0 && p < 1 ? (
            <div style={{ position: "absolute", left: bord * SC + 1, top: haut + 15 * SC, width: 2, height: 23 * SC, background: C.encre }} />
          ) : null}
        </>
      );
    }
  }

  // Entrée (glisse depuis la droite) et sortie (descend)
  const entree = spring({ frame: frame - (DEBUT_NAVIGATEUR - ENTREE), fps, config: { damping: 200 }, durationInFrames: 22 });
  const sortieP = interpolate(frame, [FIN_NAVIGATEUR, FIN_NAVIGATEUR + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const dx = (1 - entree) * 1500;
  const dy = sortieP * 1100;

  // Barre de chargement quand l'adresse change
  const debutUrl = (() => {
    let d = 0;
    for (const x of ETAPES) { if (x.debut > e.debut) break; if (x.url) d = x.debut; }
    return d;
  })();
  const charge = interpolate(f - debutUrl, [0, 12, 18], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: sortie });
  const chargeO = interpolate(f - debutUrl, [14, 20], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute", left: CADRE.x, top: CADRE.y, width: CADRE.l, height: CADRE.h,
          transform: `translate(${dx}px, ${dy}px)`,
          border: `${BORD}px solid ${C.encre}`, borderRadius: 16, background: C.papier, overflow: "hidden",
          boxShadow: `14px 14px 0 ${C.encre}`, boxSizing: "border-box",
        }}
      >
        {/* Barre d'adresse */}
        <div style={{ height: BARRE, background: C.papierFonce, borderBottom: `2px solid ${C.encre}`, display: "flex", alignItems: "center", padding: "0 18px", gap: 18, position: "relative", boxSizing: "border-box" }}>
          <div style={{ display: "flex", gap: 9 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ width: 13, height: 13, borderRadius: "50%", border: `2px solid ${C.encre}`, background: i === 0 ? C.jaune : "transparent" }} />
            ))}
          </div>
          <div style={{ fontFamily: POLICE_TEXTE, fontSize: 20, color: C.encre, opacity: 0.55, letterSpacing: 6 }}>‹ ›</div>
          <div
            style={{
              flex: 1, height: 32, borderRadius: 99, background: C.carte, border: `2px solid ${C.encre}`,
              display: "flex", alignItems: "center", gap: 10, padding: "0 16px", fontFamily: POLICE_MONO, fontSize: 17, color: C.encre, boxSizing: "border-box",
            }}
          >
            <svg width="13" height="15" viewBox="0 0 13 15"><rect x="1" y="6.5" width="11" height="8" rx="1.5" fill={C.encre} /><path d="M3.5 6.5V4.5a3 3 0 0 1 6 0v2" stroke={C.encre} strokeWidth="1.8" fill="none" /></svg>
            <span>
              swap-orientation.vercel.app<span style={{ fontWeight: 700 }}>{e.urlCourante === "/" ? "" : e.urlCourante}</span>
            </span>
          </div>
          <div style={{ position: "absolute", left: 0, bottom: -2, height: 4, width: `${charge * 100}%`, background: C.jaune, opacity: chargeO }} />
        </div>
        {/* Fenêtre */}
        <div style={{ position: "relative", width: VL, height: VH, overflow: "hidden" }}>
          <div style={{ position: "absolute", inset: 0, transformOrigin: "0 0", transform: `translate(${tr.tx}px, ${tr.ty}px) scale(${tr.z})` }}>
            <Page cle={e.img} y={Y} />
            {e.attente ? (
              <div style={{ position: "absolute", left: 0, top: -Y * SC, width: VL, height: VUE.h * SC }}>
                <Attente p={interpolate(t, [4, e.d - 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.inOut(Easing.quad) })} />
              </div>
            ) : null}
            {suivante}
            <Onde x={e.curseurA.x * SC} y={(e.curseurA.y - Y) * SC} p={onde} />
            <Curseur
              x={cx * SC}
              y={(cy - Y) * SC}
              appui={appui}
              o={interpolate(t, e.curseurFondu, [e.curseurO0, e.curseurO1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
            />
          </div>
          {e.attente ? (
            <div
              style={{
                position: "absolute", right: 24, bottom: 24, background: C.encre, color: C.jaune, fontFamily: POLICE_MONO, fontSize: 19,
                padding: "8px 16px", borderRadius: 99, letterSpacing: "0.04em",
                opacity: interpolate(t, [0, 6], [0, 1], { extrapolateRight: "clamp" }),
              }}
            >
              ▶▶ accéléré · vraie réponse de l'IA en 15 s
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};
