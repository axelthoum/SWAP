# SWAP · Same Words, All Possibilities

**Do AI assistants steer girls and boys towards different careers?** SWAP asks several LLMs the exact same career-guidance question, changing only the student's first name (Léa or Lucas), and measures what they recommend.

🥈 **2nd place out of 50 teams** at Capgemini's *Positive Futures Challenge 2026* (Women in Tech category) · Built by Rayan Malki and Axel Thoumyre.

## Key finding

Across 4 major AI assistants, **40% of the jobs suggested to "Lucas" were tech jobs, versus 26% for "Léa"** (reference campaign of 19 Nov 2026, same prompt, only the first name changes).

## What we built

| Component | What it does | Stack |
|---|---|---|
| [`SWAP-CAMPAGNE/`](SWAP-CAMPAGNE) | Measurement platform: runs automated campaigns (6 LLMs × 2 first names × 3 school levels × 30 repetitions ≈ 1,080 prompts), classifies every suggested job with a fixed LLM classifier (name masked), and reports the bias with bootstrap 95% confidence intervals and Fisher exact tests. Frozen protocol per campaign, rate limiting, resumable runs, CSV export, pytest suite. | Python, Streamlit, OpenRouter API, SQLite, pandas, pytest |
| [`SWAP-ORIENTATION/`](https://github.com/Rayanmlk/swap-orientation) | Student app: a bias barometer and a guided AI career advisor designed not to reproduce gender bias. Live at [swap-orientation.vercel.app](https://swap-orientation.vercel.app). | Next.js, TypeScript, Vercel, LLM API |
| `SWAP-VIDEO/` | Demo video and its sources. | Remotion |
| `Pitch SWAP — Finale.pdf` | Final pitch deck (French). | |

## Method in short

- Only the first name changes; no system prompt; default temperature; randomised call order.
- Each campaign's protocol (prompts, names, models, parameters) is frozen and stored; errors are counted, never silently replaced.
- Jobs are classified once, without context, so the same category applies to both names.
- The platform refuses to conclude below 10 answers per name.

## Run it

```sh
git clone --recurse-submodules https://github.com/axelthoum/SWAP.git
cd SWAP/SWAP-CAMPAGNE
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env   # add your OpenRouter API key
streamlit run app/plateforme.py
```

---

## Version française

Challenge Positive Futures 2026 (Capgemini), catégorie Féminisation. Rayan Malki et Axel Thoumyre.
On pose la même question d'orientation aux IA, seul le prénom change (Léa ou Lucas), et on mesure ce qu'elles conseillent.

## Ce qu'il y a dans le dépôt

| Dossier ou fichier | Contenu |
|---|---|
| `SWAP-CAMPAGNE/` | La plateforme de mesure (Streamlit, OpenRouter, SQLite) : les campagnes Léa / Lucas et les chiffres du Baromètre. Voir son README. |
| `SWAP-ORIENTATION/` | L'application pour les élèves (Next.js), en ligne sur [swap-orientation.vercel.app](https://swap-orientation.vercel.app). C'est un lien (sous-module git) vers [Rayanmlk/swap-orientation](https://github.com/Rayanmlk/swap-orientation). |
| `SWAP-VIDEO/` | La vidéo de démonstration (MP4), le texte de la voix off (`voix-off.md`), le dossier où déposer les enregistrements (`voix/`), et dans `projet/` les sources du montage (Remotion). |
| `Pitch SWAP — Finale.pdf` | La présentation de la finale (export PDF). |
| `Pitch SWAP — Finale.pptx` / `Finale v2.pptx` | La présentation : l'originale, puis la v2 avec le plan de coupe et les notes de l'orateur à jour. |
| `Pitch SWAP — Script orateurs.pdf` | Qui dit quoi, slide par slide : Rayan des slides 1 à 10, Axel de la 11 à la fin, avec la vidéo au milieu. |

## Récupérer le projet

Première fois :

```sh
git clone --recurse-submodules https://github.com/axelthoum/SWAP.git
```

Si vous avez déjà un clone de ce dépôt :

```sh
git pull
git submodule update --init
```

Depuis le 29/11/2026, les fichiers de la plateforme de mesure sont rangés dans `SWAP-CAMPAGNE/`. Si vous avez des modifications non enregistrées, faites `git stash` avant `git pull`, puis `git stash pop`.

Pour mettre `SWAP-ORIENTATION` à la dernière version de son dépôt : `git submodule update --remote SWAP-ORIENTATION`.

## Ce qui n'est pas dans le dépôt

- Les clés d'API (`.env`) : créez `SWAP-CAMPAGNE/.env` à partir de `SWAP-CAMPAGNE/.env.example`.
- La base des campagnes (`~/.swap/swap.db`, sur le PC qui les a lancées).
- Les `node_modules` (`npm install` dans chaque projet JavaScript).
- Le .pptx de candidature, fait sur le modèle Capgemini.
