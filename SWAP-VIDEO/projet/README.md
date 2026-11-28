# Vidéo de démonstration SWAP (Remotion)

Une vidéo d'environ 1 min 40 qui montre l'application en ligne (swap-orientation.vercel.app), avec une voix off.
Elle est écrite en code avec [Remotion](https://www.remotion.dev) : React vers MP4.

## Installer

Il faut Node 20 ou plus récent, et Google Chrome pour les captures. Copiez ce dossier **hors de OneDrive** avant `npm install` : `node_modules` pèse environ 1 Go.

```sh
npm install
npm run studio      # aperçu interactif dans le navigateur, avec la timeline
```

Sur le PC d'Axel, le projet de travail est `C:\Users\axelt\swap-video`. `node scripts/publier.mjs` le recopie dans le dépôt, dans `SWAP-VIDEO/projet/`, et met à côté les vidéos finies.

## Fichiers

- `src/voix.json` : le texte de la voix off, scène par scène.
- `src/timeline.ts` : le scénario, c'est-à-dire les étapes du parcours (captures, clics, défilements, zooms) pour chaque scène.
- `src/Navigateur.tsx`, `Chapitres.tsx`, `Intro.tsx`, `Fin.tsx` : le rendu.
- `public/captures/` et `src/captures.json` : les captures de l'application en ligne, avec la position de chaque clic.
- `public/voix/` : les voix. `temoin-*.wav` est la synthèse Windows, `finale-*.wav` sont les vraies voix.
- `script-pitch/` : la source HTML du PDF « Pitch SWAP — Script orateurs ».

## Commandes

```sh
node scripts/captures.mjs [scènes…]    # recapture l'application en ligne (« profil » fait 2 vrais appels à l'IA, limite : 5 par 10 min)
node scripts/importer-voix.mjs [dossier]  # importe les vraies voix (finale-<scène>.m4a/.wav/.mp3), coupe les blancs, égalise, recale
node scripts/durees.mjs temoin         # recale la vidéo sur la voix témoin
npx remotion render SwapDemo out/swap-demo.mp4 --crf=18          # avec la voix
npx remotion render SwapDemoMuette out/swap-demo-muette.mp4      # sans la voix
node scripts/controle.mjs 400 1200     # images fixes de contrôle
node script-pitch/pdf.mjs script-pitch/script.html "Pitch SWAP — Script orateurs.pdf"   # régénère le PDF du script
```

Smart App Control (PC d'Axel) : le rendu fonctionne. Les captures passent par le Chrome installé (`channel: "chrome"`) plutôt que par le Chromium de Playwright.
