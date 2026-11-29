# Vidéo de démonstration SWAP (Remotion)

Deux versions d'environ 2 min 20 et 2 min 40, pour la finale du Challenge Positive Futures (3/12/2026) :

- **B, « Démo appli détaillée »** (`SwapDemoB`) : le parcours complet d'Inès, une élève de seconde **fictive**, dans l'application en ligne (swap-orientation.vercel.app) : Mon profil réponse par réponse, « ce que l'IA va lire », les 5 pistes et leur « parce que tu as dit que… », la discussion (« Et pourquoi pas ingénieure dans le numérique ? »), un court passage sur le Baromètre, les pros, puis la professeure qui demande un atelier.
- **A, « Immersion »** (`SwapDemoA`) : la même démo, entrecoupée de 4 scènes de vie illustrées et animées (le soir sur son téléphone, en classe avec sa prof, la prof qui demande un atelier, la marraine en classe).

Les deux versions ont : un dialogue alterné Rayan / Axel, des sous-titres incrustés, une musique de fond qui baisse automatiquement sous les voix, des effets sonores discrets (whoosh aux changements de scène, clics, frappe, feutre, « ting »), la fenêtre de l'application toujours entière (pas de zoom dans la page : on suit seulement le défilement ; trois légères poussées de caméra ×1,04 sur toute la fenêtre aux moments clés), un curseur, un halo jaune sur le champ en cours de saisie et des surlignages jaunes sur ce dont parle la voix.
Elle est écrite en code avec [Remotion](https://www.remotion.dev) : React vers MP4.

## Installer

Il faut Node 20 ou plus récent, et Google Chrome pour les captures. Copiez ce dossier **hors de OneDrive** avant `npm install` : `node_modules` pèse environ 1 Go.

```sh
npm install
npm run studio      # aperçu interactif dans le navigateur, avec la timeline
```

Sur le PC d'Axel, le projet de travail est `C:Usersaxeltswap-video` ; `node scripts/publier.mjs` le recopie dans le dépôt (`SWAP-VIDEO/projet/`).

## Commandes

```sh
node scripts/importer-voix.mjs [dossier]   # importe les vraies voix (../voix/finale-<réplique>.m4a…), coupe les blancs, égalise, recale
node scripts/plan.mjs [A|B] [scène]        # plan minuté des deux versions (scènes, répliques, étapes)
npx remotion render SwapDemoB out/swap-demo-B.mp4 --crf=18
npx remotion render SwapDemoA out/swap-demo-A.mp4 --crf=18
node scripts/controle.mjs B s12 s48        # images fixes de contrôle (s = secondes), dans out/controle/
node scripts/voix-off.mjs                  # régénère ../voix-off.md (texte à enregistrer) depuis src/voix.json
node scripts/sons.mjs                      # refabrique les effets sonores et la musique de synthèse
node scripts/captures.mjs [scènes…]        # recapture l'application en ligne (« profil » fait 2 vrais appels à l'IA)
powershell -File scripts/voix-temoin.ps1 ; node scripts/importer-voix.mjs public/voix/brut --temoin   # voix provisoires
node script-pitch/pdf.mjs script-pitch/script.html "Pitch SWAP — Script orateurs.pdf"
```

## Fichiers

- `src/voix.json` : les 37 répliques (qui parle, scène, versions A/B, texte affiché, texte pour la synthèse vocale).
- `src/durees.json` : la durée de chaque réplique (écrit par `importer-voix.mjs` / `durees.mjs`) ; tout le montage se cale dessus.
- `src/timeline.ts` : le scénario des deux versions : scènes, et pour chaque réplique ses étapes dans l'application (captures, clics, saisies, défilements, surlignages). L'image attend la voix et la voix attend l'image : chaque choix reste lisible.
- `src/Navigateur.tsx` (l'application filmée), `Chapitres.tsx` (titres à gauche), `SousTitres.tsx`, `Vie.tsx` (scènes de vie illustrées, version A), `Intro.tsx`, `Fin.tsx`, `Sons.tsx` (voix, musique avec atténuation automatique, effets).
- `public/captures/` et `src/captures.json` : captures de l'application en ligne (29/11/2026), avec la position de chaque clic et des zones à surligner. `resultats.txt`, `discussion.txt`, `apercu.txt` : le texte exact des réponses de l'IA filmées.
- `public/voix/` : `temoin-*.wav` = voix provisoires (synthèse Windows : Paul pour Rayan, Hortense pour Axel), `finale-*.wav` = vraies voix.
- `public/sons/` : effets sonores et musique (voir ci-dessous).

## Sons et musique : sources et licences

| Fichier | Source | Licence |
|---|---|---|
| `public/sons/whoosh.wav`, `clic.wav`, `pop.wav`, `frappe.wav`, `surligne.wav`, `ting.wav` | fabriqués par synthèse avec `scripts/sons.mjs` (bruit filtré, sinusoïdes) | création originale du projet : aucun droit tiers, aucune attribution |
| `public/sons/musique-synthe.mp3` | composée et synthétisée par `scripts/sons.mjs` (100 BPM, do majeur, ~2 min 53) | création originale du projet : aucun droit tiers, aucune attribution |
| `public/sons/musique.mp3` (**facultatif**, à déposer) | un morceau choisi par Rayan sur [Pixabay Music](https://pixabay.com/music/) (par exemple dans « upbeat » ou « corporate ») | Pixabay Content License : utilisation libre, sans attribution obligatoire. Noter ici le titre et l'auteur du morceau choisi. |

Pixabay bloque le téléchargement automatique et Freesound exige un compte : d'où la synthèse. Pour utiliser un morceau Pixabay : le télécharger, puis `node scripts/preparer-musique.mjs <fichier.mp3>` (égalise son volume et le copie en `public/sons/musique.mp3`). **La vidéo fonctionne sans `musique.mp3`** ; si le fichier est présent, il remplace automatiquement la musique de synthèse (il est joué en boucle et baisse sous les voix). Il faut relancer le rendu après l'avoir déposé.

Réglages du mixage (dans `src/Sons.tsx`) : musique à 0,40 seule et 0,15 sous la voix (environ 19 dB sous la voix), effets entre 0,16 et 0,5.

## Honnêteté

Inès est fictive (aucune donnée réelle d'élève) ; ses pistes et la réponse dans la discussion sont de vraies réponses de l'IA (ChatGPT, GPT-6.1 Terra) obtenues sur l'application en ligne. Pros signalées « profils fictifs ». Chiffres : « sur 4 IA », Lucas 40 % / Léa 26 % de métiers techniques (campagne du 19/11/2026). Breda et al. (2023) : +28 %. Le formulaire d'atelier est une démonstration (il n'envoie rien), et la voix le dit.

Smart App Control (PC d'Axel) : le rendu fonctionne. Les captures passent par le Chrome installé (`channel: "chrome"`) plutôt que par le Chromium de Playwright.
