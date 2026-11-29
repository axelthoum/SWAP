import React from "react";
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";
import { C, COLONNE, POLICE_MONO, POLICE_TEXTE, POLICE_TITRE, sortie } from "./theme";
import { IdScene, Scene, Timeline } from "./timeline";
import { insecables } from "./SousTitres";

// Colonne de gauche : un titre et une ou deux idées courtes par scène. *mot* = surligné en jaune.
// « r » = la réplique de la scène qui fait apparaître la ligne ; « note » = petite ligne de source.
type Ligne = { texte: string; r?: number; note?: boolean };
const CHAPITRES: Partial<Record<IdScene, { titre: string; lignes: Ligne[] }>> = {
  accueil: { titre: "Le constat", lignes: [{ texte: "Même question. Seul le *prénom* change." }, { texte: "Métiers techniques proposés : *Lucas 40 %*, Léa 26 %.", r: 1 }, { texte: "Sur 4 IA · campagne du 19/11/2026", r: 1, note: true }] },
  "vie-soir": { titre: "Le soir", lignes: [{ texte: "Inès, en seconde, *hésite*." }, { texte: "Elle ouvre SWAP.", r: 1 }] },
  profil: { titre: "Mon profil", lignes: [{ texte: "*10 questions* sur elle." }, { texte: "Ses goûts, ce qui la *motive*.", r: 3 }, { texte: "Jamais son prénom, ni son *genre*.", r: 8 }] },
  apercu: { titre: "Avant l'envoi", lignes: [{ texte: "Elle lit ce que *l'IA va lire*." }, { texte: "Rien n'est *enregistré*.", r: 1 }] },
  pistes: { titre: "5 pistes", lignes: [{ texte: "Chacune *justifiée* par son profil." }, { texte: "Un premier pas, et les *études*.", r: 2 }] },
  discussion: { titre: "La discussion", lignes: [{ texte: "L'IA garde *son profil* en tête." }, { texte: "« Quelles études en *cybersécurité* ? »", r: 1 }] },
  barometre: { titre: "Le Baromètre", lignes: [{ texte: "Comprendre *les chiffres*." }, { texte: "Léa, Lucas, IA par IA : *les écarts*.", r: 1 }] },
  pros: { titre: "Les pros", lignes: [{ texte: "Des parcours qui *lui ressemblent*." }, { texte: "Profils fictifs (prototype)", note: true }, { texte: "Des métiers *tech* qui lui sont ouverts.", r: 1 }] },
  "vie-classe": { titre: "En classe", lignes: [{ texte: "Inès montre la page *à sa prof*." }] },
  "vie-telephone": { titre: "La prof", lignes: [{ texte: "Elle demande *un atelier*." }] },
  profs: { titre: "Les profs", lignes: [{ texte: "1 h avec *une ingénieure*." }, { texte: "*+28 %* de filles", r: 1 }, { texte: "en filière scientifique sélective (de 11 % à 14 % · Breda et al., 2023)", r: 1, note: true }] },
  "vie-marraine": { titre: "La rencontre", lignes: [{ texte: "Une marraine *en classe*." }, { texte: "« Pourquoi pas *moi* ? »", r: 1 }] },
  donnees: { titre: "Tes données", lignes: [{ texte: "Pas de compte, pas de cookies." }, { texte: "*Rien* n'est enregistré." }] },
};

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

const Chapitre: React.FC<{ s: Scene; rang: number; total: number }> = ({ s, rang, total }) => {
  const f = useCurrentFrame();
  const ch = CHAPITRES[s.id]!;
  const duree = s.duree;
  const sortieP = interpolate(f, [duree - 8, duree], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const mots = ch.titre.split(" ");
  return (
    <div style={{ position: "absolute", left: COLONNE.x, top: 150, width: COLONNE.l, opacity: 1 - sortieP, transform: `translateY(${-24 * sortieP}px)` }}>
      <div style={{ fontFamily: POLICE_MONO, fontSize: 24, color: C.encreDouce, letterSpacing: "0.12em", opacity: interpolate(f, [0, 10], [0, 1], { extrapolateRight: "clamp" }) }}>
        {String(rang + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
      </div>
      <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 62, lineHeight: 1.0, letterSpacing: "-0.035em", color: C.encre, marginTop: 12 }}>
        {mots.map((m, i) => {
          const p = sortie(interpolate(f, [2 + i * 3, 16 + i * 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
          return (
            <span key={i} style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", paddingBottom: 8 }}>
              <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 130}%)` }}>{m}&nbsp;</span>
            </span>
          );
        })}
      </div>
      <div style={{ width: 72, height: 7, background: C.jaune, marginTop: 22, marginBottom: 30, transformOrigin: "left", transform: `scaleX(${sortie(interpolate(f, [8, 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }))})` }} />
      {ch.lignes.map((l, i) => {
        const rep = s.repliques[l.r ?? 0];
        const t0 = Math.max(10, (rep ? rep.debut - s.debut : 0) + 4 + (l.r === undefined ? i * 10 : 0));
        const p = sortie(interpolate(f, [t0, t0 + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
        const sl = interpolate(f, [t0 + 8, t0 + 22], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        return (
          <div
            key={i}
            style={{
              fontFamily: l.note ? POLICE_MONO : POLICE_TEXTE, fontWeight: l.note ? 400 : 700, fontSize: l.note ? 21 : 36, lineHeight: l.note ? 1.4 : 1.22,
              color: l.note ? C.encreDouce : C.encre, marginBottom: l.note ? 22 : 22, opacity: p, transform: `translateY(${(1 - p) * 18}px)`,
            }}
          >
            <Surligne texte={insecables(l.texte)} p={sl} />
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

export const Chapitres: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const f = useCurrentFrame();
  const avecTitre = tl.scenes.filter((s) => CHAPITRES[s.id]);
  const debut = avecTitre[0].debut, fin = avecTitre[avecTitre.length - 1].debut + avecTitre[avecTitre.length - 1].duree;
  const marque = interpolate(f, [debut, debut + 15, fin - 10, fin], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: COLONNE.x, top: 70, display: "flex", alignItems: "center", gap: 14, opacity: marque }}>
        <Logo taille={46} />
        <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 36, letterSpacing: "-0.02em", color: C.encre }}>SWAP</div>
      </div>
      {avecTitre.map((s, i) => (
        <Sequence key={s.id} from={s.debut} durationInFrames={s.duree} layout="none">
          <Chapitre s={s} rang={i} total={avecTitre.length} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
