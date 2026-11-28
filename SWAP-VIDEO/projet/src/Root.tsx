import React from "react";
import { Composition } from "remotion";
import { Video } from "./Video";
import { DUREE_TOTALE } from "./timeline";
import { FPS, H, L } from "./theme";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="SwapDemo" component={Video} durationInFrames={DUREE_TOTALE} fps={FPS} width={L} height={H} defaultProps={{ voix: true }} />
    <Composition id="SwapDemoMuette" component={Video} durationInFrames={DUREE_TOTALE} fps={FPS} width={L} height={H} defaultProps={{ voix: false }} />
  </>
);
