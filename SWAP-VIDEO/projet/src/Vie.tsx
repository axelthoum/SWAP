// Scènes de vie illustrées (version A) : vecteurs simples, identité SWAP (papier, encre, surligneur jaune).
// Pas de rose ni de bleu, des personnages aux teintes variées, des animations sobres.
import React from "react";
import { AbsoluteFill, Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { BORD, C, CADRE, POLICE_MONO, POLICE_TEXTE, POLICE_TITRE, sortie } from "./theme";
import { Scene } from "./timeline";

const W = 1200, H = 763;
const T = 4; // épaisseur du trait
const ENC = C.encre;
const PEAU = { ines: "#B97A4E", prof: "#EFC9A4", marraine: "#7A4A2A", a: "#D9A877", b: "#5C3A22", c: "#F2D2B0" };
const VET = { jaune: C.jaune, olive: "#9C9763", terre: "#C9A26B", gris: "#D8D2C4", sable: "#E6D5B0", encre: "#2A2724" };
const NUIT = "#1F1E22";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const entre = (f: number, a: number, b: number) => interpolate(f, [a, b], [0, 1], clamp);

// ---------- Personnages ----------
type Coiffure = "chignon" | "carre" | "boucles" | "queue" | "court" | "nattes";
const Cheveux: React.FC<{ r: number; c: Coiffure; couleur: string; devant: boolean }> = ({ r, c, couleur, devant }) => {
  const s = { fill: couleur, stroke: ENC, strokeWidth: T, strokeLinejoin: "round" as const };
  if (!devant) {
    if (c === "chignon") return <circle cx={r * 0.15} cy={-r * 1.02} r={r * 0.42} {...s} />;
    if (c === "carre") return <path d={`M ${-r * 1.12} ${-r * 0.1} Q ${-r * 1.2} ${r * 0.95} ${-r * 0.7} ${r * 0.98} L ${r * 0.7} ${r * 0.98} Q ${r * 1.2} ${r * 0.95} ${r * 1.12} ${-r * 0.1} Z`} {...s} />;
    if (c === "boucles") return <g>{Array.from({ length: 11 }, (_, i) => { const a = Math.PI * (0.95 + (i / 10) * 1.1); return <circle key={i} cx={Math.cos(a) * r * 1.02} cy={Math.sin(a) * r * 0.98 + r * 0.05} r={r * 0.36} {...s} />; })}</g>;
    if (c === "queue") return <path d={`M ${r * 0.7} ${-r * 0.5} Q ${r * 1.7} ${-r * 0.2} ${r * 1.25} ${r * 0.9} Q ${r * 1.05} ${r * 0.3} ${r * 0.6} ${r * 0.1} Z`} {...s} />;
    if (c === "nattes") return <g><ellipse cx={-r * 0.95} cy={r * 0.6} rx={r * 0.22} ry={r * 0.5} {...s} /><ellipse cx={r * 0.95} cy={r * 0.6} rx={r * 0.22} ry={r * 0.5} {...s} /></g>;
    return null;
  }
  if (c === "boucles") return <path d={`M ${-r * 1.0} ${-r * 0.05} C ${-r * 1.05} ${-r * 1.2} ${r * 1.05} ${-r * 1.2} ${r * 1.0} ${-r * 0.05} C ${r * 0.6} ${-r * 0.55} ${-r * 0.4} ${-r * 0.6} ${-r * 1.0} ${-r * 0.05} Z`} {...s} />;
  if (c === "court") return <path d={`M ${-r * 1.02} ${r * 0.05} C ${-r * 1.1} ${-r * 1.25} ${r * 1.1} ${-r * 1.25} ${r * 1.02} ${r * 0.05} C ${r * 0.85} ${-r * 0.45} ${r * 0.2} ${-r * 0.5} ${-r * 0.3} ${-r * 0.42} C ${-r * 0.7} ${-r * 0.36} ${-r * 0.9} ${-r * 0.2} ${-r * 1.02} ${r * 0.05} Z`} {...s} />;
  // frange balayée (chignon, carré, queue, nattes)
  return <path d={`M ${-r * 1.03} ${r * 0.12} C ${-r * 1.08} ${-r * 1.22} ${r * 1.08} ${-r * 1.22} ${r * 1.03} ${r * 0.12} C ${r * 0.9} ${-r * 0.35} ${r * 0.45} ${-r * 0.55} ${-r * 0.15} ${-r * 0.5} C ${-r * 0.55} ${-r * 0.3} ${-r * 0.85} ${-r * 0.1} ${-r * 1.03} ${r * 0.12} Z`} {...s} />;
};

type TeteP = { r: number; peau: string; coiffure: Coiffure; cheveux: string; cligne?: number; sourire?: number; lunettes?: boolean; regard?: number; sourcils?: number };
const Tete: React.FC<TeteP> = ({ r, peau, coiffure, cheveux, cligne = 0, sourire = 0.5, lunettes, regard = 0, sourcils = 0 }) => {
  const oy = r * 0.08, ox = r * 0.34, gx = regard * r * 0.08;
  const ouv = Math.max(0.12, 1 - cligne);
  return (
    <g>
      <Cheveux r={r} c={coiffure} couleur={cheveux} devant={false} />
      <circle r={r} fill={peau} stroke={ENC} strokeWidth={T} />
      <Cheveux r={r} c={coiffure} couleur={cheveux} devant />
      {[-1, 1].map((k) => (
        <g key={k}>
          <ellipse cx={k * ox + gx} cy={oy} rx={r * 0.075} ry={r * 0.1 * ouv} fill={ENC} />
          <path d={`M ${k * ox - r * 0.13 + gx} ${oy - r * (0.24 + 0.06 * sourcils)} q ${r * 0.13} ${-r * 0.07} ${r * 0.26} 0`} stroke={ENC} strokeWidth={T * 0.75} fill="none" strokeLinecap="round" />
        </g>
      ))}
      {lunettes ? (
        <g fill="none" stroke={ENC} strokeWidth={T * 0.8}>
          <circle cx={-ox + gx} cy={oy} r={r * 0.21} />
          <circle cx={ox + gx} cy={oy} r={r * 0.21} />
          <path d={`M ${-ox + r * 0.21 + gx} ${oy} L ${ox - r * 0.21 + gx} ${oy}`} />
        </g>
      ) : null}
      <path d={`M ${-r * 0.22 + gx} ${r * 0.4} Q ${gx} ${r * (0.4 + 0.25 * sourire)} ${r * 0.22 + gx} ${r * 0.4}`} stroke={ENC} strokeWidth={T * 0.8} fill="none" strokeLinecap="round" />
    </g>
  );
};

// Tête vue de dos (élèves dans la classe).
const Dos: React.FC<{ r: number; peau: string; coiffure: Coiffure; cheveux: string; capuche?: string }> = ({ r, peau, coiffure, cheveux, capuche }) => {
  const s = { stroke: ENC, strokeWidth: T, strokeLinejoin: "round" as const };
  return (
    <g>
      {capuche ? <path d={`M ${-r * 1.15} ${r * 1.5} Q ${-r * 1.3} ${r * 0.6} ${-r * 0.75} ${r * 0.55} L ${r * 0.75} ${r * 0.55} Q ${r * 1.3} ${r * 0.6} ${r * 1.15} ${r * 1.5} Z`} fill={capuche} {...s} /> : null}
      <ellipse cx={-r * 0.98} cy={r * 0.1} rx={r * 0.14} ry={r * 0.22} fill={peau} {...s} />
      <ellipse cx={r * 0.98} cy={r * 0.1} rx={r * 0.14} ry={r * 0.22} fill={peau} {...s} />
      {coiffure === "boucles" ? (
        <g>{Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <circle key={i} cx={Math.cos(a) * r * 0.72} cy={Math.sin(a) * r * 0.72} r={r * 0.4} fill={cheveux} {...s} />; })}</g>
      ) : (
        <circle r={r} fill={cheveux} {...s} />
      )}
      {coiffure === "chignon" ? <circle cx={0} cy={-r * 0.55} r={r * 0.42} fill={cheveux} {...s} /> : null}
      {coiffure === "queue" ? <path d={`M ${-r * 0.2} ${r * 0.4} Q ${0} ${r * 1.5} ${r * 0.25} ${r * 0.4} Z`} fill={cheveux} {...s} /> : null}
      {coiffure === "court" ? <path d={`M ${-r * 0.5} ${r * 0.65} Q 0 ${r * 0.85} ${r * 0.5} ${r * 0.65}`} fill="none" stroke={ENC} strokeWidth={T * 0.6} /> : null}
    </g>
  );
};

// Bras : un trait épais vêtu, avec contour d'encre, terminé par une main.
const Bras: React.FC<{ d: string; vet: string; peau: string; main: [number, number]; ep?: number }> = ({ d, vet, peau, main, ep = 34 }) => (
  <g>
    <path d={d} stroke={ENC} strokeWidth={ep + 2 * T} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d={d} stroke={vet} strokeWidth={ep} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={main[0]} cy={main[1]} r={ep * 0.5} fill={peau} stroke={ENC} strokeWidth={T} />
  </g>
);

const Buste: React.FC<{ l: number; h: number; vet: string; col?: "capuche" | "veste" | "gilet" }> = ({ l, h, vet, col }) => (
  <g>
    <path d={`M ${-l / 2} ${h} L ${-l / 2} ${l * 0.28} Q ${-l / 2} 0 ${-l * 0.22} 0 L ${l * 0.22} 0 Q ${l / 2} 0 ${l / 2} ${l * 0.28} L ${l / 2} ${h} Z`} fill={vet} stroke={ENC} strokeWidth={T} strokeLinejoin="round" />
    {col === "capuche" ? <path d={`M ${-l * 0.28} ${4} Q 0 ${l * 0.32} ${l * 0.28} ${4}`} fill="none" stroke={ENC} strokeWidth={T} strokeLinecap="round" /> : null}
    {col === "capuche" ? <path d={`M ${-l * 0.08} ${l * 0.2} l -6 ${l * 0.22} M ${l * 0.08} ${l * 0.2} l 6 ${l * 0.22}`} stroke={ENC} strokeWidth={T * 0.7} strokeLinecap="round" /> : null}
    {col === "veste" ? <path d={`M ${-l * 0.2} 0 L 0 ${l * 0.42} L ${l * 0.2} 0 M 0 ${l * 0.42} L 0 ${h}`} fill="none" stroke={ENC} strokeWidth={T} strokeLinejoin="round" /> : null}
    {col === "gilet" ? <path d={`M ${-l * 0.16} 0 L ${-l * 0.04} ${h} M ${l * 0.16} 0 L ${l * 0.04} ${h}`} fill="none" stroke={ENC} strokeWidth={T} /> : null}
  </g>
);

const Cou: React.FC<{ peau: string; y: number }> = ({ peau, y }) => <rect x={-14} y={y} width={28} height={30} fill={peau} stroke={ENC} strokeWidth={T} />;

// Logo SWAP (carré jaune, flèches)
const LogoSvg: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) => (
  <g transform={`translate(${x} ${y}) scale(${t / 32})`}>
    <rect width="32" height="32" rx="4" fill={C.jaune} />
    <g fill="none" stroke={ENC} strokeWidth="3.2" strokeLinecap="square">
      <path d="M5 11.5h20M20 6l5.5 5.5L20 17" />
      <path d="M27 20.5H7M12 15l-5.5 5.5L12 26" />
    </g>
  </g>
);

// Bulle de pensée
const Bulle: React.FC<{ x: number; y: number; r: number; p: number; de: [number, number]; queue?: boolean; children?: React.ReactNode }> = ({ x, y, r, p, de, queue = true, children }) => {
  if (p <= 0) return null;
  const s = Math.min(1, p * 1.15);
  return (
    <g>
      {(queue ? [0.25, 0.55] : []).map((k, i) => (
        <circle key={i} cx={de[0] + (x - de[0]) * k} cy={de[1] + (y - de[1]) * k} r={(6 + i * 6) * Math.min(1, p * 2)} fill={C.carte} stroke={ENC} strokeWidth={T * 0.8} />
      ))}
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <ellipse rx={r * 1.25} ry={r} fill={C.carte} stroke={ENC} strokeWidth={T} />
        {children}
      </g>
    </g>
  );
};

const Etoile: React.FC<{ x: number; y: number; t: number; o: number; couleur?: string }> = ({ x, y, t, o, couleur = C.jaune }) => (
  <path d={`M ${x} ${y - t} Q ${x} ${y} ${x + t} ${y} Q ${x} ${y} ${x} ${y + t} Q ${x} ${y} ${x - t} ${y} Q ${x} ${y} ${x} ${y - t} Z`} fill={couleur} opacity={o} />
);

const cligne = (f: number, decalage = 0) => { const k = (f + decalage) % 96; return k < 4 ? Math.sin((k / 4) * Math.PI) : 0; };

// ---------- 1. Le soir : Inès hésite, sur son téléphone ----------
const Soir: React.FC<{ f: number; r2: number; duree: number }> = ({ f, r2, duree }) => {
  const icones = [
    { t: 14, el: <text x={0} y={18} textAnchor="middle" fontFamily={POLICE_TITRE} fontWeight={800} fontSize={54} fill={ENC}>π</text> },
    { t: 38, el: <g stroke={ENC} strokeWidth={T} fill="none" strokeLinecap="round"><path d="M -18 -26 C 18 -12 -18 12 18 26" /><path d="M 18 -26 C -18 -12 18 12 -18 26" /><path d="M -9 -16 h 18 M -12 0 h 24 M -9 16 h 18" strokeWidth={T * 0.7} /></g> },
    { t: 62, el: <g><circle cx={-12} cy={-4} r={12} fill={C.jaune} stroke={ENC} strokeWidth={T} /><circle cx={12} cy={-4} r={12} fill={C.jaune} stroke={ENC} strokeWidth={T} /><path d="M -24 0 L 0 26 L 24 0" fill={C.jaune} stroke={ENC} strokeWidth={T} strokeLinejoin="round" /></g> },
  ];
  const question = entre(f, 92, 102);
  const logo = spring({ frame: f - r2 - 4, fps: 30, config: { damping: 12 } });
  // zoom final sur l'écran du téléphone
  const zoom = interpolate(f, [duree - 22, duree - 4], [1, 5.5], { ...clamp, easing: Easing.in(Easing.cubic) });
  const tel = { x: 772, y: 470 };
  const respire = Math.sin(f / 18) * 2;
  return (
    <g transform={`translate(${tel.x} ${tel.y}) scale(${zoom}) translate(${-tel.x} ${-tel.y})`}>
      <rect width={W} height={H} fill={NUIT} />
      {/* fenêtre et lune */}
      <g>
        <rect x={110} y={80} width={290} height={250} rx={10} fill="#2B2A31" stroke="#55524A" strokeWidth={T} />
        <circle cx={300} cy={160} r={44} fill={C.jaune} />
        <circle cx={322} cy={146} r={40} fill="#2B2A31" />
        {[[165, 130, 9], [215, 245, 7], [355, 280, 8], [150, 290, 6], [250, 120, 5]].map(([x, y, t], i) => (
          <Etoile key={i} x={x} y={y} t={t} o={0.45 + 0.55 * Math.abs(Math.sin(f / 14 + i * 1.7))} />
        ))}
        <path d="M 255 80 V 330 M 110 205 H 400" stroke="#55524A" strokeWidth={T} />
      </g>
      {/* lit */}
      <rect x={560} y={300} width={620} height={200} rx={18} fill="#3A342C" stroke={ENC} strokeWidth={T} />
      <rect x={880} y={360} width={250} height={110} rx={40} fill={C.papierFonce} stroke={ENC} strokeWidth={T} />
      {/* halo du téléphone */}
      <defs>
        <radialGradient id="halo"><stop offset="0" stopColor={C.jaune} stopOpacity={0.45} /><stop offset="1" stopColor={C.jaune} stopOpacity={0} /></radialGradient>
      </defs>
      <ellipse cx={720} cy={420} rx={260} ry={220} fill="url(#halo)" />
      {/* Inès */}
      <g transform={`translate(800 ${470 + respire * 0.3})`}>
        <Buste l={190} h={230} vet={VET.jaune} col="capuche" />
        <Cou peau={PEAU.ines} y={-34} />
        <g transform="translate(0 -96)"><Tete r={68} peau={PEAU.ines} coiffure="chignon" cheveux="#2A211C" cligne={cligne(f, 30)} sourire={f > r2 ? 0.7 : 0.05} regard={-1} sourcils={f > r2 ? 0 : 1} /></g>
      </g>
      {/* couverture */}
      <path d="M 470 763 L 520 560 Q 700 520 900 560 Q 1100 590 1200 560 L 1200 763 Z" fill={VET.olive} stroke={ENC} strokeWidth={T} strokeLinejoin="round" />
      <path d="M 640 600 q 60 30 120 10 M 930 620 q 70 25 140 0" stroke={ENC} strokeWidth={T * 0.7} fill="none" strokeLinecap="round" />
      {/* bras et téléphone */}
      <g transform={`translate(${tel.x} ${tel.y}) rotate(-6)`}>
        <rect x={-38} y={-66} width={76} height={132} rx={12} fill={ENC} />
        <rect x={-31} y={-56} width={62} height={112} rx={6} fill="#FFF6CC" />
        {f > r2 ? <g transform={`scale(${logo})`}><LogoSvg x={-18} y={-18} t={36} /></g> : (
          <g>{[0, 1, 2].map((i) => <rect key={i} x={-22} y={-40 + i * 22} width={44 - i * 10} height={8} rx={4} fill={C.filet} />)}</g>
        )}
      </g>
      <Bras d="M 712 520 Q 680 600 738 510" vet={VET.jaune} peau={PEAU.ines} main={[738, 508]} />
      <Bras d="M 888 520 Q 905 610 806 510" vet={VET.jaune} peau={PEAU.ines} main={[806, 508]} />
      {/* pensées */}
      {f < r2 + 8 ? (
        <g opacity={1 - entre(f, r2, r2 + 8)}>
          {icones.map((ic, i) => {
            const p = sortie(entre(f, ic.t, ic.t + 10));
            const x = 540 + i * 150, y = 120 + (i === 1 ? -30 : 0);
            return <Bulle key={i} x={x} y={y} r={52} p={p} de={[760, 330]} queue={false}>{ic.el}</Bulle>;
          })}
          <Bulle x={1020} y={150} r={60} p={sortie(question)} de={[840, 330]}>
            <text x={0} y={26} textAnchor="middle" fontFamily={POLICE_TITRE} fontWeight={800} fontSize={78} fill={ENC}>?</text>
          </Bulle>
        </g>
      ) : null}
    </g>
  );
};

// ---------- 2. En classe : Inès montre la page à sa professeure ----------
const Classe: React.FC<{ f: number; duree: number }> = ({ f, duree }) => {
  const marche = sortie(entre(f, 4, 34));
  const xInes = 120 + 300 * marche;
  const pas = Math.sin(f / 3) * (1 - marche) * 6;
  const tend = sortie(entre(f, 30, 44));
  const reaction = entre(f, 50, 60);
  return (
    <g>
      <rect width={W} height={H} fill={C.papier} />
      <rect x={0} y={600} width={W} height={163} fill={C.papierFonce} />
      <path d="M 0 600 H 1200" stroke={ENC} strokeWidth={T} />
      {/* tableau */}
      <rect x={470} y={60} width={660} height={280} rx={10} fill="#262522" stroke={ENC} strokeWidth={T} />
      <g stroke="#EDE8DD" strokeWidth={4} fill="none" strokeLinecap="round" opacity={0.9}>
        <path d="M 530 280 V 110 M 530 280 H 760" />
        <path d="M 540 260 Q 620 250 680 190 T 750 120" />
      </g>
      <text x={820} y={150} fontFamily={POLICE_TITRE} fontWeight={700} fontSize={40} fill="#EDE8DD">f(x) = 2x + 1</text>
      <text x={820} y={225} fontFamily={POLICE_TITRE} fontWeight={700} fontSize={40} fill="#EDE8DD">ADN → ARN</text>
      {/* professeure derrière son bureau */}
      <g transform="translate(900 430)">
        <Bras d={`M -70 30 Q -110 90 -80 ${120 - 30 * reaction}`} vet={VET.olive} peau={PEAU.prof} main={[-80, 120 - 30 * reaction]} />
        <Buste l={170} h={190} vet={VET.olive} col="gilet" />
        <Cou peau={PEAU.prof} y={-30} />
        <g transform="translate(0 -88)"><Tete r={62} peau={PEAU.prof} coiffure="carre" cheveux="#9A948A" lunettes cligne={cligne(f, 10)} regard={-1} sourire={0.4 + 0.5 * reaction} sourcils={reaction} /></g>
      </g>
      {/* bureau */}
      <rect x={640} y={520} width={480} height={34} rx={6} fill={VET.terre} stroke={ENC} strokeWidth={T} />
      <rect x={660} y={554} width={440} height={120} fill={VET.terre} stroke={ENC} strokeWidth={T} />
      <rect x={1000} y={478} width={80} height={42} rx={4} fill={C.carte} stroke={ENC} strokeWidth={T} />
      <rect x={990} y={490} width={100} height={10} fill={C.jaune} stroke={ENC} strokeWidth={T * 0.6} />
      {/* Inès */}
      <g transform={`translate(${xInes} ${452 + Math.abs(pas)})`}>
        <path d="M -50 230 L -55 320 M 50 230 L 55 320" stroke={ENC} strokeWidth={30} strokeLinecap="round" />
        <Buste l={170} h={240} vet={VET.jaune} col="capuche" />
        <Cou peau={PEAU.ines} y={-30} />
        <g transform="translate(0 -88)"><Tete r={62} peau={PEAU.ines} coiffure="chignon" cheveux="#2A211C" cligne={cligne(f, 50)} regard={1} sourire={0.75} /></g>
        <Bras d={`M 70 40 Q ${110 + 60 * tend} ${110 - 40 * tend} ${120 + 90 * tend} ${150 - 70 * tend}`} vet={VET.jaune} peau={PEAU.ines} main={[120 + 90 * tend, 150 - 70 * tend]} />
        {/* téléphone tendu : la page Pros en miniature */}
        <g transform={`translate(${130 + 90 * tend} ${110 - 70 * tend}) rotate(${-8 + 8 * tend})`}>
          <rect x={-34} y={-62} width={68} height={120} rx={10} fill={ENC} />
          <rect x={-28} y={-54} width={56} height={104} rx={5} fill={C.carte} />
          <rect x={-22} y={-46} width={44} height={9} fill={C.jaune} />
          <circle cx={-10} cy={-14} r={11} fill={VET.terre} />
          <rect x={4} y={-20} width={20} height={5} fill={ENC} /><rect x={4} y={-10} width={14} height={4} fill={C.filet} />
          <circle cx={-10} cy={22} r={11} fill={VET.olive} />
          <rect x={4} y={16} width={20} height={5} fill={ENC} /><rect x={4} y={26} width={14} height={4} fill={C.filet} />
        </g>
      </g>
      {/* réaction de la prof */}
      <g opacity={reaction} transform={`translate(1010 300) scale(${0.6 + 0.4 * sortie(reaction)})`}>
        <circle r={40} fill={C.jaune} stroke={ENC} strokeWidth={T} />
        <path d="M -10 14 h 20 M -8 24 h 16 M -14 4 C -26 -10 -18 -32 0 -32 C 18 -32 26 -10 14 4 Z" fill="none" stroke={ENC} strokeWidth={T} strokeLinejoin="round" strokeLinecap="round" />
      </g>
    </g>
  );
};

// ---------- 3. La professeure demande un atelier sur son téléphone ----------
const Telephone: React.FC<{ f: number; duree: number }> = ({ f, duree }) => {
  const entree = sortie(entre(f, 0, 18));
  const choix = entre(f, 40, 48);
  const appui = interpolate(f, [62, 66, 72], [0, 1, 0], clamp);
  const pouce = sortie(entre(f, 30, 40));
  const zoom = interpolate(f, [duree - 20, duree - 3], [1, 4.2], { ...clamp, easing: Easing.in(Easing.cubic) });
  const cx = 600, cy = 380;
  return (
    <g transform={`translate(${cx} ${cy}) scale(${zoom}) translate(${-cx} ${-cy})`}>
      <rect width={W} height={H} fill={C.papier} />
      <circle cx={600} cy={420} r={330} fill={C.papierFonce} />
      <rect x={90} y={120} width={150} height={190} rx={8} fill={C.papierFonce} stroke={C.filet} strokeWidth={T} />
      <rect x={960} y={160} width={160} height={110} rx={8} fill={C.papierFonce} stroke={C.filet} strokeWidth={T} />
      <g transform={`translate(600 ${430 + (1 - entree) * 400}) rotate(-5)`}>
        {/* main qui tient le téléphone */}
        <path d="M -230 360 Q -200 160 -150 120 L -120 260 Z" fill={VET.olive} stroke={ENC} strokeWidth={T} strokeLinejoin="round" />
        <ellipse cx={-150} cy={150} rx={60} ry={80} fill={PEAU.prof} stroke={ENC} strokeWidth={T} />
        <rect x={-150} y={-300} width={300} height={560} rx={36} fill={ENC} />
        <rect x={-134} y={-282} width={268} height={524} rx={22} fill={C.papier} />
        {/* l'écran : la page Profs en miniature */}
        <LogoSvg x={-112} y={-262} t={26} />
        <text x={-80} y={-242} fontFamily={POLICE_TITRE} fontWeight={800} fontSize={20} fill={ENC}>SWAP</text>
        <text x={-112} y={-190} fontFamily={POLICE_TITRE} fontWeight={800} fontSize={30} fill={ENC}>Un atelier SWAP</text>
        <rect x={-116} y={-176} width={210} height={38} fill={C.jaune} />
        <text x={-112} y={-148} fontFamily={POLICE_TITRE} fontWeight={800} fontSize={30} fill={ENC}>dans ta classe.</text>
        {[["20 min", 0], ["1 h + marraine", 1]].map(([t, i]) => {
          const sel = i === 1 ? choix : 0;
          return (
            <g key={i as number} transform={`translate(-112 ${-100 + (i as number) * 70})`}>
              <rect width={224} height={54} rx={8} fill={sel > 0.5 ? C.jaune : C.carte} stroke={ENC} strokeWidth={T} />
              <circle cx={26} cy={27} r={9} fill={sel > 0.5 ? ENC : "none"} stroke={ENC} strokeWidth={T * 0.8} />
              <text x={46} y={35} fontFamily={POLICE_TEXTE} fontWeight={700} fontSize={22} fill={ENC}>{t as string}</text>
            </g>
          );
        })}
        {[0, 1].map((i) => <rect key={i} x={-112} y={50 + i * 50} width={224} height={36} rx={6} fill={C.carte} stroke={ENC} strokeWidth={T * 0.7} />)}
        <g transform={`translate(0 ${190}) scale(${1 - 0.06 * appui})`}>
          <rect x={-112} y={-26} width={224} height={52} rx={8} fill={ENC} />
          <text x={0} y={8} textAnchor="middle" fontFamily={POLICE_TEXTE} fontWeight={700} fontSize={20} fill={C.carte}>Demander un atelier</text>
        </g>
        {/* pouce */}
        <g transform={`translate(${-60 + 100 * pouce} ${200 - 30 * pouce - 8 * appui}) rotate(-35)`}>
          <rect x={-22} y={-10} width={44} height={120} rx={22} fill={PEAU.prof} stroke={ENC} strokeWidth={T} />
        </g>
      </g>
    </g>
  );
};

// ---------- 4. Une marraine vient en classe ----------
const Marraine: React.FC<{ f: number; r2: number }> = ({ f, r2 }) => {
  const entreeM = sortie(entre(f, 2, 26));
  const geste = Math.sin(f / 9) * 6;
  const main1 = sortie(entre(f, 40, 52)), main2 = sortie(entre(f, 58, 70));
  const idee = sortie(entre(f, r2 + 4, r2 + 16));
  const robot = entre(f, 10, 50);
  return (
    <g>
      <rect width={W} height={H} fill={C.papier} />
      {/* tableau et dessin d'un bras robot */}
      <rect x={140} y={50} width={720} height={330} rx={10} fill="#262522" stroke={ENC} strokeWidth={T} />
      <text x={180} y={115} fontFamily={POLICE_TITRE} fontWeight={700} fontSize={44} fill="#EDE8DD">Mon métier : ingénieure</text>
      <g stroke="#EDE8DD" strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={900} strokeDashoffset={900 * (1 - robot)}>
        <path d="M 260 340 H 400 M 330 340 V 300 L 300 220 L 420 170 L 470 210" />
        <circle cx={300} cy={220} r={14} /><circle cx={420} cy={170} r={14} />
        <path d="M 470 210 l 26 -12 M 470 210 l 20 22" />
      </g>
      <g stroke={C.jaune} strokeWidth={5} fill="none" strokeLinecap="round" opacity={robot}>
        <path d="M 560 200 h 220 M 560 250 h 170 M 560 300 h 200" />
      </g>
      {/* la marraine */}
      <g transform={`translate(${1000 + (1 - entreeM) * 260} 330)`}>
        <Bras d={`M -70 40 Q -130 ${0 + geste} -170 ${-60 + geste}`} vet={VET.terre} peau={PEAU.marraine} main={[-170, -60 + geste]} />
        <Buste l={180} h={300} vet={VET.terre} col="veste" />
        <rect x={34} y={60} width={36} height={24} rx={4} fill={C.jaune} stroke={ENC} strokeWidth={T * 0.7} />
        <Cou peau={PEAU.marraine} y={-30} />
        <g transform="translate(0 -92)"><Tete r={64} peau={PEAU.marraine} coiffure="boucles" cheveux="#1E1A17" cligne={cligne(f, 20)} regard={-1} sourire={0.8} /></g>
      </g>
      {/* les élèves, de dos */}
      <rect x={0} y={640} width={W} height={123} fill={VET.terre} stroke={ENC} strokeWidth={T} />
      {[
        { x: 140, peau: PEAU.a, c: "queue" as Coiffure, ch: "#5A3B22", main: main1 },
        { x: 360, peau: PEAU.ines, c: "chignon" as Coiffure, ch: "#2A211C", cap: VET.jaune, ines: true },
        { x: 580, peau: PEAU.b, c: "court" as Coiffure, ch: "#1A1614", main: main2 },
        { x: 800, peau: PEAU.c, c: "court" as Coiffure, ch: "#B98A4E" },
        { x: 1030, peau: PEAU.b, c: "boucles" as Coiffure, ch: "#2A211C" },
      ].map((e, i) => (
        <g key={i} transform={`translate(${e.x} ${590 + (i % 2) * 8})`}>
          {e.main ? <Bras d={`M 40 60 Q 70 ${20 - 90 * e.main} 60 ${-30 - 120 * e.main}`} vet={VET.gris} peau={e.peau} main={[60, -30 - 120 * e.main]} ep={28} /> : null}
          <path d="M -90 140 Q -95 60 -40 50 L 40 50 Q 95 60 90 140 Z" fill={e.cap ?? (i % 2 ? VET.olive : VET.gris)} stroke={ENC} strokeWidth={T} />
          <Dos r={52} peau={e.peau} coiffure={e.c} cheveux={e.ch} capuche={e.cap} />
        </g>
      ))}
      {/* l'idée d'Inès */}
      <Bulle x={470} y={470} r={58} p={idee} de={[380, 540]}>
        <g transform="translate(0 4)">
          <circle cx={0} cy={-8} r={26} fill={C.jaune} stroke={ENC} strokeWidth={T} />
          <path d="M -10 22 h 20 M -8 32 h 16" stroke={ENC} strokeWidth={T} strokeLinecap="round" />
          {[0, 1, 2, 3, 4].map((k) => { const a = -Math.PI * (0.1 + k * 0.2); return <path key={k} d={`M ${Math.cos(a) * 36} ${-8 + Math.sin(a) * 36} L ${Math.cos(a) * 48} ${-8 + Math.sin(a) * 48}`} stroke={ENC} strokeWidth={T * 0.8} strokeLinecap="round" />; })}
        </g>
      </Bulle>
      {idee > 0 ? [[560, 420], [400, 400], [585, 505]].map(([x, y], i) => <Etoile key={i} x={x} y={y} t={10 * idee} o={0.6 + 0.4 * Math.sin(f / 5 + i)} couleur={ENC} />) : null}
    </g>
  );
};

// ---------- Cadre commun (même place que la fenêtre de l'application) ----------
export const Vie: React.FC<{ s: Scene }> = ({ s }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const duree = s.duree;
  const r2 = s.repliques[1] ? s.repliques[1].debut - s.debut : duree;
  // volet d'entrée (de droite à gauche) et de sortie (vers la gauche), avec une bande jaune en tête
  const pin = sortie(entre(f, 0, 14));
  const pout = interpolate(f, [duree - 12, duree], [0, 1], { ...clamp, easing: Easing.in(Easing.cubic) });
  const fondu = s.id === "vie-soir" || s.id === "vie-telephone" ? 1 - entre(f, duree - 6, duree) : 1;
  const gauche = (1 - pin) * 100;
  const droite = s.id === "vie-soir" || s.id === "vie-telephone" ? 0 : pout * 100;
  const leger = spring({ frame: f, fps, config: { damping: 200 }, durationInFrames: 20 });
  let contenu: React.ReactNode = null;
  if (s.id === "vie-soir") contenu = <Soir f={f} r2={r2} duree={duree} />;
  if (s.id === "vie-classe") contenu = <Classe f={f} duree={duree} />;
  if (s.id === "vie-telephone") contenu = <Telephone f={f} duree={duree} />;
  if (s.id === "vie-marraine") contenu = <Marraine f={f} r2={r2} />;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div
        style={{
          position: "absolute", left: CADRE.x, top: CADRE.y, width: CADRE.l, height: CADRE.h,
          clipPath: `inset(-20px ${droite}% -20px ${gauche}%)`, opacity: fondu,
        }}
      >
        <div style={{ position: "absolute", inset: 0, border: `${BORD}px solid ${ENC}`, borderRadius: 16, overflow: "hidden", background: C.papier, boxShadow: `12px 12px 0 ${ENC}`, boxSizing: "border-box" }}>
          <svg viewBox={`0 0 ${W} ${H}`} width={CADRE.l - 2 * BORD} height={CADRE.h - 2 * BORD} preserveAspectRatio="xMidYMid slice" style={{ display: "block", transform: `scale(${1.04 - 0.04 * leger})` }}>
            {contenu}
          </svg>
          <div style={{ position: "absolute", left: 18, top: 16, fontFamily: POLICE_MONO, fontSize: 18, letterSpacing: "0.1em", color: s.id === "vie-soir" ? C.papier : C.encreDouce, opacity: 0.75 }}>
            SCÈNE ILLUSTRÉE
          </div>
        </div>
        {pin < 1 ? <div style={{ position: "absolute", top: 0, bottom: 0, left: `${gauche}%`, width: 14, background: C.jaune, transform: "translateX(-7px)" }} /> : null}
        {pout > 0 && droite > 0 ? <div style={{ position: "absolute", top: 0, bottom: 0, right: `${droite}%`, width: 14, background: C.jaune, transform: "translateX(7px)" }} /> : null}
      </div>
    </AbsoluteFill>
  );
};
