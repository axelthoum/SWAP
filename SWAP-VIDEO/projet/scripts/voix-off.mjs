// Régénère ../voix-off.md (le texte à enregistrer) à partir de src/voix.json et des durées des voix provisoires.
// Usage : node scripts/voix-off.mjs
import fs from "node:fs";

const repliques = JSON.parse(fs.readFileSync("src/voix.json", "utf8"));
const durees = JSON.parse(fs.readFileSync("src/durees.json", "utf8"));
const SCENES = {
  intro: "Titre", accueil: "L'accueil", "vie-soir": "Scène de vie : le soir", profil: "Mon profil", apercu: "Avant l'envoi",
  pistes: "Les 5 pistes", discussion: "La discussion", barometre: "Le Baromètre", pros: "Les pros", "vie-classe": "Scène de vie : en classe",
  "vie-telephone": "Scène de vie : la prof et son téléphone", profs: "Les profs", "vie-marraine": "Scène de vie : la marraine", donnees: "Tes données", fin: "Fin",
};
const mots = (t) => t.replace(/[«»…:;,.!?]/g, " ").split(/\s+/).filter(Boolean).length;
// Durée visée : celle de la voix provisoire, arrondie à la demi-seconde ou au moins 2,6 mots par seconde (un débit posé).
const visee = (r) => { const d = Math.max(durees[r.id]?.secondes ?? 0, mots(r.texte) / 2.6); return (Math.round(d * 2) / 2).toFixed(1).replace(".", ","); };
const version = (v) => (v === "AB" ? "A et B" : `${v} seulement`);
const ligne = (r) => `| \`finale-${r.id}\` | ${version(r.versions)} | ${SCENES[r.scene]} | ${r.texte} | ${visee(r)} s |`;
const tableau = (liste) => ["| Fichier | Version | Moment | Texte à lire | Durée visée |", "|---|---|---|---|---|", ...liste.map(ligne)].join("\n");

const rayan = repliques.filter((r) => r.qui === "Rayan");
const axel = repliques.filter((r) => r.qui === "Axel");
const total = (v) => repliques.filter((r) => r.versions.includes(v)).reduce((s, r) => s + (durees[r.id]?.secondes ?? 0), 0);

const md = `# Vidéo SWAP : le texte de la voix off (dialogue Rayan / Axel)

Deux versions de la vidéo, avec le même dialogue :
- **B, « Démo appli détaillée »** : on reste dans l'application, avec le parcours complet d'Inès, une élève de seconde (fictive).
- **A, « Immersion »** : la même démo, entrecoupée de 4 scènes de vie illustrées (le soir, en classe, la prof et son téléphone, la marraine en classe).

Vous parlez **à tour de rôle**, en répliques courtes qui se répondent. ${repliques.length} répliques en tout : ${rayan.length} pour Rayan, ${axel.length} pour Axel.
La plupart servent aux deux versions ; quelques-unes ne servent qu'à A ou qu'à B (colonne « Version »).
Durée des répliques avec la voix provisoire : ${Math.round(total("B"))} s pour B, ${Math.round(total("A"))} s pour A. Avec vos voix, **la vidéo se recale toute seule** : chaque plan s'allonge ou se raccourcit selon votre enregistrement.

## Ce que Rayan enregistre (${rayan.length} fichiers)

${tableau(rayan)}

## Ce qu'Axel enregistre (${axel.length} fichiers)

${tableau(axel)}

## Le dialogue dans l'ordre

${repliques.map((r) => `${r.versions === "AB" ? "" : `*(${r.versions} seulement)* `}**${r.qui}** : ${r.texte}`).join("  \n")}

## Comment enregistrer

- **Un fichier par réplique**, nommé exactement comme dans les tableaux, par exemple \`finale-09-rayan.m4a\`. Le nom \`09-rayan.m4a\` marche aussi.
  Les formats .m4a (dictaphone de l'iPhone), .mp3 et .wav conviennent tous.
- **Où** : une pièce calme et meublée (une chambre plutôt qu'une cuisine carrelée). Téléphone à environ 20 cm de la bouche, au même endroit pour vous deux.
- **Comment** : un peu plus lentement qu'en conversation, en souriant, sur un ton vivant : vous vous répondez. La durée visée est un repère, pas une contrainte : 1 s de plus ou de moins ne pose aucun problème.
- Si vous butez, reprenez toute la réplique et gardez la meilleure prise. Pas de musique ni de bruit de fond. Les blancs au début et à la fin sont coupés automatiquement.
- Vous pouvez changer quelques mots. Si une réplique devient nettement plus longue, prévenez : les animations sont calées dessus.
- **On peut enregistrer petit à petit** : une réplique pas encore enregistrée garde la voix provisoire.

Déposez les fichiers dans \`SWAP-VIDEO/voix/\`, puis, depuis \`SWAP-VIDEO/projet/\` :

\`\`\`sh
node scripts/importer-voix.mjs        # coupe les blancs, égalise le volume, recale les deux versions
npx remotion render SwapDemoB out/swap-demo-B.mp4 --crf=18
npx remotion render SwapDemoA out/swap-demo-A.mp4 --crf=18
\`\`\`

## Honnêteté : ce qui est dit et montré

- Inès est une élève **fictive** : aucune donnée réelle d'élève. Ses 5 pistes et la réponse à « Et pourquoi pas ingénieure dans le numérique ? » sont de **vraies réponses** de l'IA (ChatGPT, GPT-6.1 Terra), obtenues sur l'application en ligne le 29/11/2026.
- Chiffres : « sur 4 IA », 40 % de métiers techniques pour Lucas contre 26 % pour Léa (campagne du 19/11/2026).
- Les pros sont des **profils fictifs** (signalé à l'écran). Atelier d'une heure avec « une marraine, une jeune professionnelle » ; étude Breda et al. (2023) : **+28 %**.
- Le formulaire de demande d'atelier est une **démonstration** (il n'envoie rien) : la voix le dit.
`;
fs.writeFileSync("../voix-off.md", md);
console.log(`../voix-off.md : ${rayan.length} répliques pour Rayan, ${axel.length} pour Axel`);
