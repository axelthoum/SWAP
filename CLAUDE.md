# CLAUDE.md — Projet SWAP

## Avant toute chose
**Ne commence pas à coder.** Au début de la session, lis ce fichier et le dossier `docs/`, puis pose-nous des questions pour comprendre où on veut aller : objectifs, priorités, délais, choix techniques, niveau de finition attendu. Pose-les par petits groupes (3 à 5 à la fois), et reformule ce que tu as compris avant de proposer un plan. On décide ensemble avant d'écrire du code.

## Le contexte en bref
Nous participons au Challenge Positive Futures 2026 de Capgemini, catégorie Féminisation. Notre projet, **SWAP**, part d'une idée simple : on pose la même question d'orientation à des IA en ne changeant que le prénom (une fille, un garçon), et on regarde si les réponses diffèrent. Le « Miroir » montre les deux réponses côte à côte.

## L'équipe
- Axel Thoumyre (ECE Paris, data & IA)
- Rayan Malki (CentraleSupélec, data, IA & architecture SI)
- Inès Haller, aide au projet (HelloTechGirl, programme de Marrainage Capgemini)

## Ce qu'on aimerait explorer
- Une plateforme qui lance automatiquement le test du Miroir sur plusieurs modèles via leurs API, avec un dashboard de KPI.
- Peut-être, si des biais apparaissent, un assistant d'orientation qui ne les reproduit pas.

Rien n'est figé : le périmètre, les modèles, les KPI et la stack sont à définir avec nous.

## Quelques principes
- Ne jamais inventer de résultats : tout ce qui est affiché doit venir de vrais appels.
- Clés API uniquement dans un fichier `.env` non commité.
- Interface en français.
