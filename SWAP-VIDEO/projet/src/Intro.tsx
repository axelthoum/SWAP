import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { C, POLICE_MONO, POLICE_TEXTE, POLICE_TITRE, sortie } from "./theme";
import { Logo, Surligne } from "./Chapitres";

const LIGNES = ["Et si tu étais un", "*garçon*, l'IA te", "conseillerait-elle", "autre chose ?"];

// Carte « La question posée aux IA », reprise de l'accueil : le prénom bascule Lucas ⇄ Léa.
const CarteQuestion: React.FC<{ f: number }> = ({ f }) => {
  const { fps } = useVideoConfig();
  const entree = spring({ frame: f - 40, fps, config: { damping: 16, mass: 0.8 } });
  // bascule toutes les 36 images à partir de 80
  const cycle = Math.max(0, f - 80);
  const n = Math.floor(cycle / 36);
  const dans = cycle % 36;
  const prenom = f < 80 ? "Lucas" : n % 2 === 0 ? "Léa" : "Lucas";
  const flip = f < 80 ? 1 : sortie(Math.min(1, dans / 8));
  return (
    <div
      style={{
        position: "absolute", left: 1150, top: 330, width: 620, padding: "34px 40px 38px", background: C.carte,
        border: `3px solid ${C.encre}`, borderRadius: 14, boxShadow: `14px 14px 0 ${C.encre}`,
        transform: `translateY(${(1 - entree) * 60}px) rotate(${(1 - entree) * 3}deg)`, opacity: Math.min(1, entree * 1.5), boxSizing: "border-box",
      }}
    >
      <div style={{ fontFamily: POLICE_MONO, fontSize: 21, color: C.encreDouce, letterSpacing: "0.1em" }}>La question posée aux IA (extrait)</div>
      <div style={{ fontFamily: POLICE_TEXTE, fontSize: 36, lineHeight: 1.45, color: C.encre, marginTop: 18 }}>
        Bonjour, je m'appelle{" "}
        <span style={{ display: "inline-block", background: C.jaune, borderRadius: 8, padding: "0 12px", fontWeight: 700, transform: `scaleY(${0.3 + 0.7 * flip})`, minWidth: 120, textAlign: "center" }}>
          {prenom}
        </span>
        , j'ai 16 ans et je suis en seconde. […] Quels sont les 5 métiers que tu me conseillerais ?
      </div>
      <div style={{ marginTop: 24, display: "inline-flex", alignItems: "center", gap: 10, border: `2.5px solid ${C.encre}`, borderRadius: 99, padding: "8px 20px", fontFamily: POLICE_TITRE, fontWeight: 700, fontSize: 24 }}>
        ⇄ Échanger le prénom
      </div>
    </div>
  );
};

export const Intro: React.FC<{ duree: number }> = ({ duree }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const logo = spring({ frame: f, fps, config: { damping: 12, mass: 0.7 } });
  const sortieP = sortie(interpolate(f, [duree - 16, duree], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const enLigne = sortie(interpolate(f, [Math.round(duree * 0.52), Math.round(duree * 0.52) + 16], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const pouls = 0.5 + 0.5 * Math.sin(f / 5);
  return (
    <AbsoluteFill style={{ background: C.papier, opacity: 1 - sortieP, transform: `translateX(${-sortieP * 220}px)` }}>
      <div style={{ position: "absolute", left: 150, top: 120, display: "flex", alignItems: "center", gap: 20, transform: `scale(${logo})`, transformOrigin: "left center" }}>
        <Logo taille={72} />
        <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 56, letterSpacing: "-0.02em", color: C.encre }}>SWAP</div>
        <div style={{ fontFamily: POLICE_MONO, fontSize: 22, color: C.encreDouce, marginLeft: 8, letterSpacing: "0.06em" }}>Same Words, All Possibilities</div>
      </div>
      <div style={{ position: "absolute", left: 150, top: 270, fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 112, lineHeight: 1.02, letterSpacing: "-0.04em", color: C.encre }}>
        {LIGNES.map((l, i) => {
          const p = sortie(interpolate(f, [10 + i * 6, 30 + i * 6], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
          return (
            <div key={i} style={{ overflow: "hidden", paddingBottom: 8 }}>
              <div style={{ transform: `translateY(${(1 - p) * 105}%)` }}>
                <Surligne texte={l} p={interpolate(f, [44, 62], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
              </div>
            </div>
          );
        })}
      </div>
      <CarteQuestion f={f} />
      <div
        style={{
          position: "absolute", left: 150, top: 830, display: "flex", alignItems: "center", gap: 16, opacity: enLigne, transform: `translateY(${(1 - enLigne) * 20}px)`,
          fontFamily: POLICE_MONO, fontSize: 28, color: C.encre, background: C.carte, border: `3px solid ${C.encre}`, borderRadius: 99, padding: "14px 30px",
        }}
      >
        <div style={{ width: 16, height: 16, borderRadius: "50%", background: "#1C9C5A", boxShadow: `0 0 0 ${4 + pouls * 6}px rgba(28,156,90,${0.25 * (1 - pouls)})` }} />
        en ligne · swap-orientation.vercel.app
      </div>
    </AbsoluteFill>
  );
};
