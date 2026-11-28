import React from "react";
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";
import { C, POLICE_MONO, POLICE_TEXTE, POLICE_TITRE, sortie } from "./theme";
import { IdScene, SCENES } from "./timeline";
import { CADRE } from "./Navigateur";

// Texte de la colonne de gauche. *mot* = surligné en jaune. « a » = moment d'apparition (fraction de la scène).
type Ligne = { texte: string; a: number };
const CHAPITRES: Partial<Record<IdScene, { titre: string; lignes: Ligne[] }>> = {
  accueil: { titre: "L'accueil", lignes: [{ texte: "La même question.", a: 0.08 }, { texte: "Seul le *prénom* change.", a: 0.3 }, { texte: "Et l'*écart* apparaît.", a: 0.62 }] },
  profil: { titre: "Mon profil", lignes: [{ texte: "*10 questions*, 5 minutes.", a: 0.1 }, { texte: "Ses goûts, ce qui la motive.", a: 0.32 }, { texte: "Jamais son prénom. Jamais son *genre*.", a: 0.78 }] },
  apercu: { titre: "Avant l'envoi", lignes: [{ texte: "Elle voit ce que l'IA *va lire*.", a: 0.15 }, { texte: "Et peut le corriger.", a: 0.45 }] },
  pistes: { titre: "5 pistes", lignes: [{ texte: "Chaque piste est *justifiée*.", a: 0.12 }, { texte: "La discussion *continue*.", a: 0.55 }] },
  barometre: { titre: "Le Baromètre", lignes: [{ texte: "La mesure, *IA par IA*.", a: 0.15 }, { texte: "De vraies réponses d'IA.", a: 0.55 }] },
  pros: { titre: "Les pros", lignes: [{ texte: "Des femmes en *sciences*.", a: 0.1 }, { texte: "Profils fictifs (prototype).", a: 0.32 }, { texte: "Pas un *seul chemin*.", a: 0.62 }] },
  profs: { titre: "Les profs", lignes: [{ texte: "*20 min* ou *1 h* en classe.", a: 0.15 }, { texte: "En *quelques clics*.", a: 0.55 }] },
  donnees: { titre: "Tes données", lignes: [{ texte: "Pas de compte.", a: 0.12 }, { texte: "Pas de cookies.", a: 0.3 }, { texte: "*Rien* n'est enregistré.", a: 0.5 }] },
};
const IDS = Object.keys(CHAPITRES) as IdScene[];

const LARGEUR = CADRE.x - 80 - 56;

// Texte avec passages *surlignés* (le jaune balaie de gauche à droite).
export const Surligne: React.FC<{ texte: string; p: number }> = ({ texte, p }) => (
  <>
    {texte.split(/(\*[^*]+\*)/g).map((m, i) =>
      m.startsWith("*") ? (
        <span
          key={i}
          style={{
            backgroundImage: `linear-gradient(${C.jaune}, ${C.jaune})`, backgroundRepeat: "no-repeat",
            backgroundSize: `${Math.max(0, Math.min(1, p)) * 100}% 100%`, padding: "0 0.12em", margin: "0 -0.04em",
            borderRadius: "0.12em", boxDecorationBreak: "clone", WebkitBoxDecorationBreak: "clone",
          }}
        >
          {m.slice(1, -1)}
        </span>
      ) : (
        <span key={i}>{m}</span>
      ),
    )}
  </>
);

const Chapitre: React.FC<{ id: IdScene; duree: number; rang: number }> = ({ id, duree, rang }) => {
  const f = useCurrentFrame();
  const ch = CHAPITRES[id]!;
  const sortieP = interpolate(f, [duree - 8, duree], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const mots = ch.titre.split(" ");
  return (
    <div style={{ position: "absolute", left: 80, top: 0, bottom: 0, width: LARGEUR, display: "flex", flexDirection: "column", justifyContent: "center", opacity: 1 - sortieP, transform: `translateY(${-24 * sortieP}px)` }}>
      <div style={{ fontFamily: POLICE_MONO, fontSize: 22, color: C.encreDouce, letterSpacing: "0.12em", opacity: interpolate(f, [0, 10], [0, 1], { extrapolateRight: "clamp" }) }}>
        {String(rang + 1).padStart(2, "0")} / {String(IDS.length).padStart(2, "0")}
      </div>
      <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 74, lineHeight: 1.0, letterSpacing: "-0.035em", color: C.encre, marginTop: 14 }}>
        {mots.map((m, i) => {
          const p = sortie(interpolate(f, [3 + i * 3, 17 + i * 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
          return (
            <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", paddingBottom: 6 }}>
              <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 130}%)` }}>{m}&nbsp;</span>
            </span>
          );
        })}
      </div>
      <div style={{ width: 64, height: 6, background: C.encre, marginTop: 26, marginBottom: 26, transformOrigin: "left", transform: `scaleX(${sortie(interpolate(f, [8, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))})` }} />
      {ch.lignes.map((l, i) => {
        const t0 = Math.round(l.a * duree);
        const p = sortie(interpolate(f, [t0, t0 + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
        const s = interpolate(f, [t0 + 8, t0 + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={i} style={{ fontFamily: POLICE_TEXTE, fontSize: 34, lineHeight: 1.3, color: C.encre, marginBottom: 14, opacity: p, transform: `translateY(${(1 - p) * 18}px)` }}>
            <Surligne texte={l.texte} p={s} />
          </div>
        );
      })}
    </div>
  );
};

// Petite frise de progression (8 chapitres) en bas de la colonne.
const Frise: React.FC = () => {
  const f = useCurrentFrame();
  const scenes = SCENES.filter((s) => IDS.includes(s.id));
  const debut = scenes[0].debut, fin = scenes[scenes.length - 1].debut + scenes[scenes.length - 1].duree;
  const o = interpolate(f, [debut, debut + 15, fin - 10, fin], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 80, bottom: 84, display: "flex", gap: 10, opacity: o }}>
      {scenes.map((s) => {
        const p = interpolate(f, [s.debut, s.debut + s.duree], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div key={s.id} style={{ width: 38, height: 8, borderRadius: 99, border: `2px solid ${C.encre}`, overflow: "hidden", boxSizing: "border-box" }}>
            <div style={{ width: `${p * 100}%`, height: "100%", background: p >= 1 ? C.encre : C.jaune }} />
          </div>
        );
      })}
    </div>
  );
};

export const Logo: React.FC<{ taille: number }> = ({ taille }) => (
  <svg width={taille} height={taille} viewBox="0 0 32 32">
    <rect width="32" height="32" rx="4" fill={C.jaune} />
    <g fill="none" stroke={C.encre} strokeWidth="3.2" strokeLinecap="square">
      <path d="M5 11.5h20M20 6l5.5 5.5L20 17" />
      <path d="M27 20.5H7M12 15l-5.5 5.5L12 26" />
    </g>
  </svg>
);

export const Chapitres: React.FC = () => {
  const f = useCurrentFrame();
  const premiers = SCENES.filter((s) => IDS.includes(s.id));
  const debut = premiers[0].debut, fin = premiers[premiers.length - 1].debut + premiers[premiers.length - 1].duree;
  const marque = interpolate(f, [debut, debut + 15, fin - 10, fin], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 80, top: 80, display: "flex", alignItems: "center", gap: 14, opacity: marque }}>
        <Logo taille={44} />
        <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 34, letterSpacing: "-0.02em", color: C.encre }}>SWAP</div>
        <div style={{ fontFamily: POLICE_MONO, fontSize: 18, color: C.encreDouce, marginLeft: 6, letterSpacing: "0.06em" }}>· l'application</div>
      </div>
      {premiers.map((s) => (
        <Sequence key={s.id} from={s.debut} durationInFrames={s.duree} layout="none">
          <Chapitre id={s.id} duree={s.duree} rang={IDS.indexOf(s.id)} />
        </Sequence>
      ))}
      <Frise />
    </AbsoluteFill>
  );
};
