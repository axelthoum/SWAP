import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { C, POLICE_MONO, POLICE_TEXTE, SOUS_TITRES } from "./theme";
import { Timeline } from "./timeline";

export const insecables = (t: string) => t.replace(/ ([?!:;»%])/g, "\u00a0$1").replace(/« /g, "«\u00a0");


// Sous-titres incrustés : la réplique en cours, avec le prénom de qui parle (Rayan / Axel).
// Le bandeau reste en place entre deux répliques rapprochées : seul le texte change.
export const SousTitres: React.FC<{ tl: Timeline }> = ({ tl }) => {
  const f = useCurrentFrame();
  const reps = tl.repliques;
  let i = -1;
  for (let k = 0; k < reps.length; k++) if (reps[k].debut - 3 <= f) i = k;
  if (i < 0) return null;
  const r = reps[i], prec = reps[i - 1], suiv = reps[i + 1];
  const finAffichage = suiv ? Math.min(r.debut + r.duree + 12, suiv.debut - 3) : r.debut + r.duree + 12;
  if (f > finAffichage + 5) return null;
  const enchaine = prec && r.debut - (prec.debut + prec.duree) < 18; // bandeau déjà là
  const continue_ = suiv && suiv.debut - (r.debut + r.duree) < 18;
  const oBoite = Math.min(
    enchaine ? 1 : interpolate(f, [r.debut - 3, r.debut + 3], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
    continue_ ? 1 : interpolate(f, [finAffichage, finAffichage + 5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }),
  );
  const oTexte = interpolate(f, [r.debut - 3, r.debut + 2], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 1080 - SOUS_TITRES.bas, display: "flex", justifyContent: "center", opacity: oBoite }}>
        <div
          style={{
            maxWidth: SOUS_TITRES.largeur, background: "rgba(20,20,20,0.94)", borderRadius: 14, padding: "14px 30px 16px",
            display: "flex", alignItems: "baseline", gap: 20, boxShadow: "0 6px 18px rgba(0,0,0,0.18)",
          }}
        >
          <span style={{ fontFamily: POLICE_MONO, fontSize: 24, fontWeight: 700, color: C.jaune, letterSpacing: "0.12em", textTransform: "uppercase", flexShrink: 0, opacity: oTexte }}>
            {r.qui}
          </span>
          <span style={{ fontFamily: POLICE_TEXTE, fontWeight: 700, fontSize: 40, lineHeight: 1.28, color: "#FFFDF8", opacity: oTexte }}>{insecables(r.texte)}</span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
