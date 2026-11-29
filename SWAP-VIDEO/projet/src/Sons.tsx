import React from "react";
import { Audio, getStaticFiles, interpolate, Sequence, staticFile } from "remotion";
import { Timeline } from "./timeline";

// Musique : public/sons/musique.mp3 si Rayan l'a déposée (Pixabay), sinon la musique de synthèse.
const fichiers = (() => { try { return getStaticFiles().map((f) => f.name); } catch { return [] as string[]; } })();
export const MUSIQUE = fichiers.includes("sons/musique.mp3") ? "sons/musique.mp3" : "sons/musique-synthe.mp3";

const FORT = 0.45; // musique seule (titres, transitions)
const BAS = 0.16; // musique sous la voix : nettement plus basse

// Volume de la musique image par image : elle baisse 8 images avant chaque réplique et remonte après.
function volumeMusique(tl: Timeline, f: number) {
  let v = FORT;
  for (const r of tl.repliques) {
    const a = r.debut - 8, b = r.debut, c = r.debut + r.duree, d = c + 14;
    if (f < a || f > d) continue;
    const k = f < b ? interpolate(f, [a, b], [0, 1]) : f <= c ? 1 : interpolate(f, [c, d], [1, 0]);
    v = Math.min(v, FORT - (FORT - BAS) * k);
  }
  const entree = interpolate(f, [0, 20], [0.4, 1], { extrapolateRight: "clamp" });
  const sortie = interpolate(f, [tl.duree - 75, tl.duree - 5], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return v * entree * sortie;
}

export const Sons: React.FC<{ tl: Timeline; voix: boolean; musique: boolean; effets: boolean }> = ({ tl, voix, musique, effets }) => (
  <>
    {musique ? <Audio src={staticFile(MUSIQUE)} loop volume={(f) => volumeMusique(tl, f)} /> : null}
    {voix
      ? tl.repliques.map((r) => (
          <Sequence key={r.id} from={r.debut} durationInFrames={r.duree + 15} layout="none">
            <Audio src={staticFile(r.fichier)} />
          </Sequence>
        ))
      : null}
    {effets
      ? tl.sons.map((s, i) => (
          <Sequence key={i} from={Math.max(0, s.f)} durationInFrames={45} layout="none">
            <Audio src={staticFile(`sons/${s.son}.wav`)} volume={s.v} />
          </Sequence>
        ))
      : null}
  </>
);
