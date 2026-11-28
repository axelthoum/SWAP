import React from "react";
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, POLICE_MONO, POLICE_TEXTE, POLICE_TITRE, sortie } from "./theme";
import { Logo, Surligne } from "./Chapitres";

export const Fin: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const d = 10; // laisse le navigateur sortir
  const apparait = (a: number, b = 16) => sortie(interpolate(f, [d + a, d + a + b], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }));
  const carte = spring({ frame: f - d - 14, fps, config: { damping: 15, mass: 0.8 } });
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", left: 150, top: 150, display: "flex", alignItems: "center", gap: 20, opacity: apparait(0) }}>
        <Logo taille={72} />
        <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 56, letterSpacing: "-0.02em", color: C.encre }}>SWAP</div>
      </div>
      <div style={{ position: "absolute", left: 150, top: 300, fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 124, lineHeight: 1.0, letterSpacing: "-0.04em", color: C.encre }}>
        {["Same Words,", "All *Possibilities*."].map((l, i) => {
          const p = apparait(4 + i * 6, 18);
          return (
            <div key={i} style={{ overflow: "hidden", paddingBottom: 10 }}>
              <div style={{ transform: `translateY(${(1 - p) * 105}%)` }}>
                <Surligne texte={l} p={interpolate(f, [d + 26, d + 44], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", left: 150, top: 590, fontFamily: POLICE_TEXTE, fontSize: 40, lineHeight: 1.4, color: C.encreDouce, opacity: apparait(20), transform: `translateY(${(1 - apparait(20)) * 16}px)` }}>
        Mêmes mots, mêmes possibilités.
        <br />
        Pour Léa comme pour Lucas.
      </div>
      <div
        style={{
          position: "absolute", left: 1250, top: 200, width: 520, padding: 40, background: C.carte, border: `3px solid ${C.encre}`, borderRadius: 16,
          boxShadow: `14px 14px 0 ${C.encre}`, boxSizing: "border-box", textAlign: "center",
          transform: `translateY(${(1 - carte) * 80}px) rotate(${(1 - carte) * -3}deg)`, opacity: Math.min(1, carte * 1.5),
        }}
      >
        <Img src={staticFile("qr.svg")} style={{ width: 400, height: 400, display: "block", margin: "0 auto" }} />
        <div style={{ fontFamily: POLICE_TITRE, fontWeight: 800, fontSize: 40, marginTop: 28, color: C.encre, letterSpacing: "-0.02em" }}>Essayez-la</div>
        <div style={{ fontFamily: POLICE_MONO, fontSize: 24, marginTop: 8, color: C.encreDouce }}>swap-orientation.vercel.app</div>
      </div>
      <div style={{ position: "absolute", left: 150, bottom: 110, fontFamily: POLICE_MONO, fontSize: 22, color: C.encreDouce, letterSpacing: "0.06em", opacity: apparait(30) }}>
        Rayan Malki · Axel Thoumyre · Challenge Positive Futures 2026
      </div>
    </AbsoluteFill>
  );
};
