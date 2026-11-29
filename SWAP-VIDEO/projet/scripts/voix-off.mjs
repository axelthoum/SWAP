// Régénère ../voix-off.md (le texte à enregistrer pour la vidéo A) et ../voix/LISEZMOI.md à partir de src/voix.json.
// Usage : node scripts/voix-off.mjs
import fs from "node:fs";

const toutes = JSON.parse(fs.readFileSync("src/voix.json", "utf8"));
const repliques = toutes.filter((r) => r.versions.includes("A")); // seule la version A « Immersion » est retenue
const durees = JSON.parse(fs.readFileSync("src/durees.json", "utf8"));
const SCENES = {
  intro: "Titre", accueil: "L'accueil", "vie-soir": "Scène de vie : le soir", "vie-classe": "Scène de vie : en classe", "vie-telephone": "Scène de vie : la prof et son téléphone", "vie-marraine": "Scène de vie : la marraine", profil: "Mon profil", apercu: "Avant l'envoi", pistes: "Les 5 pistes",
  discussion: "La discussion", barometre: "Le Baromètre", pros: "Les pros", profs: "Les profs", fin: "Fin",
};
const mots = (t) => t.replace(/[«»…:;,.!?]/g, " ").split(/\s+/).filter(Boolean).length;
const visee = (r) => { const d = Math.max(durees[r.id]?.secondes ?? 0, mots(r.texte) / 2.6); return (Math.round(d * 2) / 2).toFixed(1).replace(".", ","); };
const ligne = (r) => `| \`finale-${r.id}\` | ${SCENES[r.scene]} | ${r.texte} | ${visee(r)} s |`;
const tableau = (liste) => ["| Fichier | Moment | Texte à lire | Durée visée |", "|---|---|---|---|", ...liste.map(ligne)].join("\n");
const rayan = repliques.filter((r) => r.qui === "Rayan");
const axel = repliques.filter((r) => r.qui === "Axel");
const total = repliques.reduce((s, r) => s + (durees[r.id]?.secondes ?? 0), 0);

const md = `# Vidéo SWAP (« Immersion ») : le texte de la voix off

Le parcours d'Inès, une élève de seconde **fictive** : sa démarche dans l'application en ligne, entrecoupée de 4 scènes de vie illustrées (le soir, en classe, la prof et son téléphone, la marraine en classe).
Vous parlez **à tour de rôle**, en répliques courtes : ${repliques.length} répliques, ${rayan.length} pour Rayan, ${axel.length} pour Axel
(environ ${Math.round(total)} s de voix avec la voix provisoire). Avec vos voix, **la vidéo se recale toute seule**.

## Ce que Rayan enregistre (${rayan.length} fichiers)

${tableau(rayan)}

## Ce qu'Axel enregistre (${axel.length} fichiers)

${tableau(axel)}

## Le dialogue dans l'ordre

${repliques.map((r) => `**${r.qui}** : ${r.texte}`).join("  \n")}

## Comment enregistrer

- **Un fichier par réplique**, nommé exactement comme dans les tableaux, par exemple \`finale-09-rayan.m4a\` (\`09-rayan.m4a\` marche aussi). Formats : .m4a, .mp3, .wav.
- Une pièce calme et meublée, le téléphone à environ 20 cm de la bouche, au même endroit pour vous deux.
- Un peu plus lentement qu'en conversation, en souriant, sur un ton vivant : vous vous répondez. La durée visée est un repère.
- Si vous butez, reprenez toute la réplique. Les blancs au début et à la fin sont coupés automatiquement.
- **On peut enregistrer petit à petit** : une réplique absente garde la voix provisoire.

Déposez les fichiers dans \`SWAP-VIDEO/voix/\`, puis, depuis \`SWAP-VIDEO/projet/\` :

\`\`\`sh
node scripts/importer-voix.mjs
npx remotion render SwapDemoA out/swap-demo-A.mp4 --crf=18
\`\`\`

## Honnêteté

- Inès est **fictive**. Ses 5 pistes, les études possibles et la réponse à « Quelles études pour travailler en cybersécurité ? » sont de **vraies réponses** de l'IA (ChatGPT, GPT-6.1 Terra), obtenues sur l'application en ligne le 30/11/2026.
- Chiffres : « sur 4 IA », 40 % de métiers techniques pour Lucas contre 26 % pour Léa (campagne du 19/11/2026).
- Pros : **profils fictifs** (affiché à l'écran) ; on ne dit jamais qu'une personne travaille chez Capgemini : on parle de métiers « qu'on retrouve dans des entreprises comme Capgemini ». Atelier d'une heure avec une marraine : **+28 %** de filles en filière scientifique sélective, de 11 % à 14 % (Breda et al., 2023).
- Le formulaire de demande d'atelier est une **démonstration** : la voix le dit.
`;
fs.writeFileSync("../voix-off.md", md);

const lisez = `# Les enregistrements de la voix off (Rayan et Axel)

La vidéo est un **dialogue** : Rayan et Axel parlent à tour de rôle.
Le texte et la durée visée de chaque réplique sont dans **\`../voix-off.md\`**.

- Rayan (${rayan.length}) : ${rayan.map((r) => `\`finale-${r.id}\``).join(", ")}.
- Axel (${axel.length}) : ${axel.map((r) => `\`finale-${r.id}\``).join(", ")}.
- Un fichier par réplique (.m4a, .mp3 ou .wav), nommé exactement ainsi. On peut enregistrer petit à petit.

Déposez les fichiers ici, puis, depuis \`../projet\` : \`node scripts/importer-voix.mjs\` (coupe les blancs, égalise le volume, recale la vidéo).
`;
fs.writeFileSync("../voix/LISEZMOI.md", lisez);
console.log(`voix-off.md et LISEZMOI : ${rayan.length} répliques pour Rayan, ${axel.length} pour Axel`);
