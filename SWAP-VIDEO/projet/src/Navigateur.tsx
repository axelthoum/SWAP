import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from "remotion";
import { BARRE, BORD, C, CADRE, POLICE_MONO, VL, douce, sortie } from "./theme";
import { EtapeResolue, IMAGES, SurlResolu, Timeline, VUE } from "./timeline";

export const SC = VL / VUE.l; // px CSS -> px vidéo
export const VH = Math.round(VUE.h * SC);

const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const ENTREE = 16; // le navigateur glisse pendant la fin de l'intro

// Temps « application » correspondant à une image de la vidéo (les scènes de vie le figent).
export function tempsApp(tl: Timeline, frame: number): number {
  const scenes = tl.scenes;
  const i = Math.max(0, scenes.findIndex((s) => frame >= s.debut && frame < s.debut + s.duree));
  const s = scenes[i];
  if (s.type === "app") return s.appDebut + (frame - s.debut);
  if (s.type === "titre") return 0;
  if (s.type === "fin") return tl.appDuree - 1;
  // scène de vie : on garde la dernière image pendant le volet d'entrée, puis on prépare la scène suivante
  const prec = scenes.slice(0, i).reverse().find((x) => x.type === "app");
  const suiv = scenes.slice(i + 1).find((x) => x.type === "app");
  if (frame - s.debut < 16 && prec) return prec.appDebut + prec.duree - 1;
  return suiv ? suiv.appDebut : tl.appDuree - 1;
}

const etapeA = (tl: Timeline, f: number): EtapeResolue => {
  let e = tl.etapes[0];
  for (const x of tl.etapes) if (x.debut <= f) e = x; else break;
  return e;
};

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

const Page: React.FC<{ cle: string; y: number; style?: React.CSSProperties }> = ({ cle, y, style }) => {
  const img = IMAGES[cle];
  const yy = Math.min(Math.max(0, y), Math.max(0, img.hauteur - VUE.h));
  return <Img src={staticFile(img.fichier)} style={{ position: "absolute", left: 0, top: -yy * SC, width: VL, height: img.hauteur * SC, ...style }} />;
};

const Curseur: React.FC<{ x: number; y: number; appui: number; o: number; z: number }> = ({ x, y, appui, o, z }) => (
  <svg
    width={40}
    height={40}
    viewBox="0 0 24 24"
    style={{ position: "absolute", left: x - 7, top: y - 4, opacity: o, transform: `scale(${(1 - 0.15 * appui) / z})`, transformOrigin: "7px 4px", filter: "drop-shadow(0 3px 4px rgba(0,0,0,.35))" }}
  >
    <path d="M5.5 3.2 L5.5 19.6 L9.6 15.6 L12.4 21.6 L15.1 20.4 L12.3 14.5 L18 14.5 Z" fill={C.encre} stroke="#fff" strokeWidth={1.4} strokeLinejoin="round" />
  </svg>
);

const Onde: React.FC<{ x: number; y: number; p: number }> = ({ x, y, p }) => {
  if (p <= 0 || p >= 1) return null;
  const r = 6 + 24 * sortie(p);
  return (
    <div style={{ position: "absolute", left: x - r, top: y - r, width: 2 * r, height: 2 * r, borderRadius: "50%", background: C.jaune, opacity: 0.6 * (1 - p), border: `3px solid ${C.encre}`, boxSizing: "border-box" }} />
  );
};

// Surlignage : feutre jaune (balaye de gauche à droite) ou cadre d'encre (se dessine).
const Surlignage: React.FC<{ s: SurlResolu; t: number; Y: number }> = ({ s, t, Y }) => {
  const p0 = s.deja ? 99 : t - s.a;
  if (p0 < 0) return null;
  return (
    <>
      {s.boites.map((bx, i) => {
        const x = bx.x * SC, y = (bx.y - Y) * SC, w = bx.w * SC, h = bx.h * SC;
        if (s.style === "jaune") {
          const p = sortie(interpolate(p0 - i * 6, [0, 9], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
          return (
            <div key={i} style={{ position: "absolute", left: x - 3, top: y + 1, width: (w + 6) * p, height: h - 2, background: C.jaune, mixBlendMode: "multiply", borderRadius: 3, transform: "rotate(-0.4deg)", opacity: 0.95 }} />
          );
        }
        const m = 7, W = w + 2 * m, H = h + 2 * m, per = 2 * (W + H);
        const p = interpolate(p0 - i * 4, [0, 12], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
        return (
          <svg key={i} width={W + 8} height={H + 8} style={{ position: "absolute", left: x - m - 4, top: y - m - 4, overflow: "visible" }}>
            <rect x={4} y={4} width={W} height={H} rx={8} fill="none" stroke={s.style === "cadreClair" ? C.jaune : C.encre} strokeWidth={4} strokeDasharray={per} strokeDashoffset={per * (1 - p)} strokeLinecap="round" />
          </svg>
        );
      })}
    </>
  );
};

// Halo sur le champ actif (saisie) : attire l'œil sans zoomer.
const Halo: React.FC<{ b: { x: number; y: number; w: number; h: number }; Y: number; o: number }> = ({ b, Y, o }) =>
  o <= 0 ? null : (
    <div style={{ position: "absolute", left: (b.x - 5) * SC, top: (b.y - Y - 5) * SC, width: (b.w + 10) * SC, height: (b.h + 10) * SC, borderRadius: 10, boxShadow: `0 0 0 5px ${C.jaune}, 0 0 22px 6px rgba(255,214,10,0.55)`, opacity: o }} />
  );

// Barre de progression de l'attente, accélérée.
const Attente: React.FC<{ p: number }> = ({ p }) => (
  <>
    <div style={{ position: "absolute", left: 320 * SC, top: 355 * SC, width: 640 * SC * Math.max(0.02, p), height: 8 * SC, background: C.encre, borderRadius: 99 }} />
    <div style={{ position: "absolute", left: 316 * SC, top: 368 * SC, width: 80 * SC, height: 26 * SC, background: C.papier }} />
    <div style={{ position: "absolute", left: 320 * SC, top: 371 * SC, fontFamily: POLICE_MONO, fontSize: 14 * SC, color: C.encreDouce, letterSpacing: "0.08em" }}>
      {Math.max(1, Math.round(19 * p))} s
    </div>
  </>
);

export const Navigateur: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const premiere = tl.scenes.find((s) => s.type === "app")!;
  const fin = tl.scenes.find((s) => s.type === "fin")!;
  if (frame < premiere.debut - ENTREE || frame > fin.debut + 30) return null;

  const fa = Math.max(0, Math.min(tempsApp(tl, frame), tl.appDuree - 1));
  const e = etapeA(tl, fa);
  const t = fa - e.debut;
  const Y = defilement(e, t);
  const pousse = zoomA(e, t).z; // poussée de caméra sur toute la fenêtre (1 à 1,04)
  const tr = { tx: 0, ty: 0, z: 1 };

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
      const largeur = Math.min(a.w - 20, 18 + (a.texte ?? "").length * 8.9);
      const lignes = Math.max(1, Math.ceil((18 + (a.texte ?? "").length * 8.9) / (a.w - 20)));
      const bord = a.x + 16 + (largeur - 16) * (lignes > 1 ? 1 : p);
      const droite = VL - bord * SC;
      // texte sur plusieurs lignes : on révèle de haut en bas ; sur une ligne : de gauche à droite
      const bas = lignes > 1 ? (IMAGES[e.suivante].hauteur - a.y - 6 - (a.h - 6) * p) * SC : (IMAGES[e.suivante].hauteur - a.y - a.h + 3) * SC;
      suivante = (
        <>
          <div style={{ position: "absolute", left: (a.x + 2) * SC, top: haut + 2 * SC, width: (a.w - 4) * SC, height: (a.h - 4) * SC, background: C.carte, borderRadius: 3 }} />
          <Page cle={e.suivante} y={Y} style={{ clipPath: `inset(${(a.y + 3) * SC}px ${Math.max(0, droite)}px ${Math.max(0, bas)}px ${gauche + 3 * SC}px)` }} />
          {p > 0 && p < 1 && lignes === 1 ? <div style={{ position: "absolute", left: bord * SC + 1, top: haut + 15 * SC, width: 2, height: 23 * SC, background: C.encre }} /> : null}
        </>
      );
    }
  }

  // Entrée (glisse depuis la droite) et sortie (descend)
  const entree = spring({ frame: frame - (premiere.debut - ENTREE), fps, config: { damping: 200 }, durationInFrames: 24 });
  const sortieP = interpolate(frame, [fin.debut, fin.debut + 18], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.in(Easing.cubic) });
  const dx = (1 - entree) * 1500;
  const dy = sortieP * 1100;

  // Barre de chargement quand l'adresse change
  const charge = interpolate(fa - e.debutUrl, [0, 12, 18], [0, 1, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: sortie });
  const chargeO = interpolate(fa - e.debutUrl, [14, 20], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute", left: CADRE.x, top: CADRE.y, width: CADRE.l, height: CADRE.h,
          transform: `translate(${dx}px, ${dy}px) scale(${pousse})`, transformOrigin: "50% 50%",
          border: `${BORD}px solid ${C.encre}`, borderRadius: 16, background: C.papier, overflow: "hidden",
          boxShadow: `12px 12px 0 ${C.encre}`, boxSizing: "border-box",
        }}
      >
        {/* Barre d'adresse */}
        <div style={{ height: BARRE, background: C.papierFonce, borderBottom: `2px solid ${C.encre}`, display: "flex", alignItems: "center", padding: "0 18px", gap: 18, position: "relative", boxSizing: "border-box" }}>
          <div style={{ display: "flex", gap: 9 }}>
            {[0, 1, 2].map((i) => (
              <div key={i} style={{ width: 13, height: 13, borderRadius: "50%", border: `2px solid ${C.encre}`, background: i === 0 ? C.jaune : "transparent" }} />
            ))}
          </div>
          <div
            style={{
              flex: 1, height: 32, borderRadius: 99, background: C.carte, border: `2px solid ${C.encre}`,
              display: "flex", alignItems: "center", gap: 10, padding: "0 16px", fontFamily: POLICE_MONO, fontSize: 19, color: C.encre, boxSizing: "border-box",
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
            {e.action?.type === "saisie" ? <Halo b={e.action} Y={Y} o={interpolate(t, [e.tDepart, e.tDepart + 8, e.d - 4, e.d], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} /> : null}
            {e.surlignages.map((s, i) => <Surlignage key={i} s={s} t={t} Y={Y} />)}
            <Onde x={e.curseurA.x * SC} y={(e.curseurA.y - Y) * SC} p={onde} />
            <Curseur
              x={cx * SC}
              y={(cy - Y) * SC}
              z={tr.z}
              appui={appui}
              o={interpolate(t, e.curseurFondu, [e.curseurO0, e.curseurO1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })}
            />
          </div>
          {e.badge ? (
            <div
              style={{
                position: "absolute", right: 22, bottom: 22, background: C.encre, color: C.jaune, fontFamily: POLICE_MONO, fontSize: 22,
                padding: "9px 18px", borderRadius: 99, letterSpacing: "0.03em",
                opacity: interpolate(t, [0, 6], [0, 1], { extrapolateRight: "clamp" }),
              }}
            >
              {e.badge}
            </div>
          ) : null}
        </div>
      </div>
    </AbsoluteFill>
  );
};

