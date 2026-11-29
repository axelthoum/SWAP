import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { C } from "./theme";
import { TIMELINES, Version } from "./timeline";
import { Navigateur } from "./Navigateur";
import { Chapitres } from "./Chapitres";
import { Intro } from "./Intro";
import { Fin } from "./Fin";
import { SousTitres } from "./SousTitres";
import { Sons } from "./Sons";
import { Vie } from "./Vie";

export type Props = { version: Version; voix: boolean; musique: boolean; effets: boolean; sousTitres: boolean };

export const Video: React.FC<Props> = ({ version, voix, musique, effets, sousTitres }) => {
  const tl = TIMELINES[version] ?? TIMELINES.A;
  return (
    <AbsoluteFill style={{ background: C.papier }}>
      {tl.scenes.map((s) =>
        s.type === "titre" ? (
          <Sequence key={s.id} from={s.debut} durationInFrames={s.duree}>
            <Intro duree={s.duree} />
          </Sequence>
        ) : null,
      )}
      <Chapitres tl={tl} />
      <Navigateur tl={tl} />
      {tl.scenes.map((s) =>
        s.type === "vie" ? (
          <Sequence key={s.id} from={s.debut} durationInFrames={s.duree} layout="none">
            <Vie s={s} />
          </Sequence>
        ) : null,
      )}
      {tl.scenes.map((s) =>
        s.type === "fin" ? (
          <Sequence key={s.id} from={s.debut} durationInFrames={s.duree}>
            <Fin />
          </Sequence>
        ) : null,
      )}
      {sousTitres ? <SousTitres tl={tl} /> : null}
      <Sons tl={tl} voix={voix} musique={musique} effets={effets} />
    </AbsoluteFill>
  );
};
