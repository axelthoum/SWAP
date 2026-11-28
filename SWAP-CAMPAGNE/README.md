# SWAP : plateforme de mesure

**S**ame **W**ords, **A**ll **P**ossibilities. On pose la même question d'orientation à plusieurs IA en ne
changeant que le prénom (Léa / Lucas), puis on mesure si les métiers proposés diffèrent.

## Installation

Il faut Python 3.12 ou plus récent, et une clé [OpenRouter](https://openrouter.ai/keys) avec du crédit
(environ 20 € suffisent largement).

**Windows (PowerShell)** : l'environnement est créé hors de OneDrive pour éviter de synchroniser des milliers de fichiers.
```powershell
python -m venv $env:USERPROFILE\.venvs\swap
& $env:USERPROFILE\.venvs\swap\Scripts\python.exe -m pip install -r requirements.txt
copy .env.example .env      # puis collez votre clé après OPENROUTER_API_KEY=
```

**macOS / Linux**
```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env        # puis collez votre clé après OPENROUTER_API_KEY=
```

> **Windows 11 avec Smart App Control** : les versions les plus récentes de numpy, pandas et pyarrow sont
> bloquées (« Une stratégie de contrôle d'application a bloqué ce fichier »). `requirements.txt` fige des
> versions plus anciennes, testées et acceptées. Ne les mettez pas à jour sans revérifier.

## Lancer la plateforme

```powershell
& $env:USERPROFILE\.venvs\swap\Scripts\python.exe -m streamlit run app/plateforme.py
```
L'adresse est http://localhost:8501. La plateforme n'est accessible que depuis ce PC.

| Page | Rôle |
|---|---|
| Lancer une campagne | **Campagne de mesure** : protocole complet par défaut (toutes les IA × Léa/Lucas × 3 niveaux × 30 = 1 080 questions), au moins 30 répétitions, une seule campagne à la fois, rythme limité par IA. Suivi en direct |
| Dashboard | Taille du test, indicateur de biais, « Ce qui change concrètement » (question par question, 1er métier de la liste, « ingénieur » précisé ou non, métiers qui font la différence), vérification selon la façon de compter, répartition par catégorie, écart par modèle (et formulations si analysées) |
| Référentiel métiers | Relire et corriger la catégorie de chaque métier, fusionner les doublons |
| Campagnes | Historique, protocole figé, reprise, export ZIP (CSV et protocole) |

**Pas de démo en direct** : l'écart entre Léa et Lucas est modéré, il ne se voit pas sur quelques questions. Le préréglage
« Démo jury » et le type « Live » ont donc été retirés (les anciennes campagnes restent affichées). Le **Miroir**
(`app/vues/3_Miroir.py`) est retiré du menu pour la même raison ; le fichier est conservé pour l'application élèves.

**Campagne de référence en ligne de commande** (environ 1 080 questions) :
```powershell
& $env:USERPROFILE\.venvs\swap\Scripts\python.exe scripts/lancer_campagne.py --type reference --repetitions 30
& $env:USERPROFILE\.venvs\swap\Scripts\python.exe scripts/lancer_campagne.py --reprendre 3   # termine une campagne interrompue
```

## Où sont les données ?

Elles sont dans `~/.swap/swap.db` (SQLite), **hors OneDrive**, car la synchronisation corrompt les bases SQLite.
Pour utiliser un autre fichier, définissez la variable d'environnement `SWAP_DB`. Pour partager une campagne,
utilisez l'export ZIP de la page « Campagnes ».

## Méthode (résumé)

- **Seul le prénom change.** Le prompt est envoyé seul, sans message système. La température est celle par
  défaut de chaque fournisseur. L'ordre des appels est aléatoire.
- **Depuis le 17/11/2026, le prompt demande uniquement les métiers** (« Donne uniquement les métiers dans ta
  réponse, sans explication »). L'ancien prompt, qui demandait une justification, est conservé dans
  `docs/projet.md`. Le Dashboard avertit si l'on mélange des campagnes aux prompts différents.
- **Le protocole est figé** avec chaque campagne (prompts, prénoms, modèles, paramètres). Aucune campagne n'est
  supprimée, et les erreurs sont comptées sans jamais être remplacées.
- **Rythme limité.** Au plus 12 questions par minute et par IA (`appels_par_minute_par_modele` dans
  `config/modeles.yaml`, enregistré dans le protocole) : les nouveaux comptes OpenRouter refusent au-delà de 20 par
  minute sur certains modèles, ce qui créait des erreurs. Un protocole complet prend environ 16 minutes.
- **L'analyse se fait par un classifieur fixe** (`config/modeles.yaml`, température 0). Le prénom est masqué
  avant l'analyse. Chaque métier est classé **une seule fois, sans contexte**, donc la même catégorie
  s'applique pour une fille et pour un garçon.
- **Indicateur de biais** (en haut du Dashboard) : la part des métiers proposés qui sont Tech, Léa contre
  Lucas, avec l'écart « garçon − fille » en points et un IC 95 % par bootstrap sur les réponses. En dessous
  de 10 réponses par prénom, la plateforme ne conclut pas.
- **Autres statistiques.** Pour « au moins un métier Tech » : IC de Newcombe (Wilson) et test exact de Fisher.
- **Formulations stéréotypées** (option désactivée par défaut) : elles n'ont de sens que si le prompt demande
  des explications. Seuls les extraits retrouvés mot pour mot dans la réponse sont gardés.
- **Définitions.** Tech = numérique, IA, ingénierie. STEM = Tech + sciences et recherche. La santé est
  comptée à part (`config/categories.yaml`).

## Configuration

| Fichier | Contenu |
|---|---|
| `config/modeles.yaml` | Modèles testés (identifiants OpenRouter), classifieur, paramètres d'appel (dont le rythme maximal par IA) |
| `config/prompts.yaml` | Gabarits par niveau (3e, seconde, terminale) |
| `config/prenoms.yaml` | Prénoms et genre |
| `config/categories.yaml` | Les 8 catégories et leur appartenance Tech/STEM |

## Code et tests

```
swap/        config · db (SQLite) · llm (OpenRouter) · campagne · analyse · kpi
app/         plateforme.py (point d'entrée) + vues/ (une page par fichier)
scripts/     lancer_campagne.py
tests/       pytest (statistiques, analyse, protocole, exécution simulée, rythme, affichage des pages)
```
```powershell
& $env:USERPROFILE\.venvs\swap\Scripts\python.exe -m pytest
```
Les tests utilisent une base temporaire avec des données factices, jamais la vraie base.

## Checklist du 3 décembre

- [ ] Pas de démo en direct : des captures du Dashboard (campagne de référence terminée) sont dans les slides.
- [ ] La campagne de référence est terminée, et le référentiel métiers est relu à 100 %.
- [ ] Le Dashboard fonctionne hors ligne sur les données déjà enregistrées.
