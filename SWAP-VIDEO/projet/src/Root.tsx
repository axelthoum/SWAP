import React from "react";
import { Composition } from "remotion";
import { Video } from "./Video";
import { TIMELINES } from "./timeline";
import { FPS, H, L } from "./theme";

const tout = { voix: true, musique: true, effets: true, sousTitres: true };
export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="SwapDemoB" component={Video} durationInFrames={TIMELINES.B.duree} fps={FPS} width={L} height={H} defaultProps={{ version: "B" as const, ...tout }} />
    <Composition id="SwapDemoA" component={Video} durationInFrames={TIMELINES.A.duree} fps={FPS} width={L} height={H} defaultProps={{ version: "A" as const, ...tout }} />
  </>
);
