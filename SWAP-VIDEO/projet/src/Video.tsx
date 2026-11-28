import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile } from "remotion";
import { C } from "./theme";
import { SCENES, scene } from "./timeline";
import { Navigateur } from "./Navigateur";
import { Chapitres } from "./Chapitres";
import { Intro } from "./Intro";
import { Fin } from "./Fin";

export type Props = { voix: boolean };

export const Video: React.FC<Props> = ({ voix }) => {
  const intro = scene("intro");
  const fin = scene("fin");
  return (
    <AbsoluteFill style={{ background: C.papier }}>
      <Sequence from={intro.debut} durationInFrames={intro.duree}>
        <Intro duree={intro.duree} />
      </Sequence>
      <Chapitres />
      <Navigateur />
      <Sequence from={fin.debut} durationInFrames={fin.duree}>
        <Fin />
      </Sequence>
      {voix
        ? SCENES.map((s) => (
            <Sequence key={s.id} from={s.audioDebut} layout="none">
              <Audio src={staticFile(s.audio)} />
            </Sequence>
          ))
        : null}
    </AbsoluteFill>
  );
};
