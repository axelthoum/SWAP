"""Lancer une campagne en ligne de commande (pratique pour la campagne de référence).

Exemples :
    python scripts/lancer_campagne.py --type reference --repetitions 30
    python scripts/lancer_campagne.py --nom "Test rapide" --modeles openai/gpt-6.1-terra --niveaux seconde --repetitions 1
    python scripts/lancer_campagne.py --reprendre 3        # appels manquants d'une campagne interrompue
    python scripts/lancer_campagne.py --analyser 3         # analyses manquantes seulement
"""

from __future__ import annotations

import argparse
import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from swap import db  # noqa: E402
from swap.campagne import analyser_seulement, construire_protocole, estimer, executer, plan_appels  # noqa: E402
from swap.config import charger, cle_api  # noqa: E402
from swap.llm import recuperer_tarifs  # noqa: E402


def main() -> int:
    config = charger()
    ap = argparse.ArgumentParser(description="SWAP : lancer une campagne de test")
    ap.add_argument("--nom", default=None)
    ap.add_argument("--type", choices=["exploration", "reference", "live"], default="exploration")
    ap.add_argument("--modeles", nargs="+", default=[m.id for m in config.modeles])
    ap.add_argument("--prenoms", nargs="+", default=[p.prenom for p in config.prenoms])
    ap.add_argument("--niveaux", nargs="+", default=list(config.niveaux), choices=list(config.niveaux))
    ap.add_argument("--repetitions", type=int, default=30)
    ap.add_argument("--avec-formulations", action="store_true",
                    help="analyser aussi les formulations (utile seulement si le prompt demande des explications)")
    ap.add_argument("--reprendre", type=int, metavar="ID")
    ap.add_argument("--analyser", type=int, metavar="ID")
    ap.add_argument("--oui", action="store_true", help="ne pas demander de confirmation")
    a = ap.parse_args()

    if not cle_api():
        print("Clé OPENROUTER_API_KEY absente du fichier .env", file=sys.stderr)
        return 1
    db.initialiser()
    formulations = a.avec_formulations

    if a.analyser:
        asyncio.run(analyser_seulement(a.analyser, formulations))
        print(f"Analyses de la campagne #{a.analyser} terminées.")
        return 0

    if a.reprendre:
        cid = a.reprendre
        proto = db.campagne(cid)["protocole"]
    else:
        inconnus = set(a.modeles) - {m.id for m in config.modeles}
        if inconnus:
            print(f"Modèles absents de config/modeles.yaml : {', '.join(inconnus)}", file=sys.stderr)
            return 1
        proto = construire_protocole(config, a.modeles, a.prenoms, a.niveaux, a.repetitions)
        est = estimer(proto, recuperer_tarifs(), formulations)
        cout = "inconnu" if est["cout_usd"] is None else f"≈ {est['cout_usd']:.2f} $"
        print(f"{est['appels']} questions · coût estimé {cout} · durée estimée ≈ {est['duree_min']:.0f} min")
        if not a.oui and input("Lancer ? [o/N] ").strip().lower() not in ("o", "oui", "y"):
            return 0
        nom = a.nom or ("Campagne de référence" if a.type == "reference" else "Exploration (CLI)")
        cid = db.creer_campagne(nom, a.type, proto)

    total = len(plan_appels(proto))
    compteur = {"n": len(db.combos_existants(cid))}

    def progression():
        compteur["n"] += 1
        print(f"\r#{cid} : {compteur['n']}/{total} réponses", end="", flush=True)

    asyncio.run(executer(cid, formulations, on_progress=progression))
    c = db.campagne(cid)
    print(f"\nCampagne #{cid} : {c['statut']}. Résultats dans le dashboard (streamlit run app/plateforme.py).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
