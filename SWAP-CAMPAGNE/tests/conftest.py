import sys
from pathlib import Path

import pytest

RACINE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RACINE))
sys.path.insert(0, str(RACINE / "app"))


@pytest.fixture
def base_temporaire(tmp_path, monkeypatch):
    """Base SQLite jetable, propre à chaque test (jamais la vraie base)."""
    monkeypatch.setenv("SWAP_DB", str(tmp_path / "test.db"))
    from swap import db
    db.initialiser()
    return db


@pytest.fixture
def campagne_synthetique(base_temporaire):
    """Données FACTICES pour tester le code (jamais affichées hors des tests).

    2 modèles × (Léa, Lucas) × 10 répétitions ; on fixe à la main qui reçoit un métier Tech.
    """
    db = base_temporaire
    from swap.campagne import construire_protocole
    from swap.config import charger

    config = charger()
    modeles = [m.id for m in config.modeles[:2]]
    proto = construire_protocole(config, modeles, ["Léa", "Lucas"], ["seconde"], 10, graine=1)
    cid = db.creer_campagne("Test synthétique", "reference", proto)
    for metier, cat in [("développeur web", "numerique_ia"), ("psychologue", "social"), ("avocat", "droit_eco"),
                        ("ingénieur aéronautique", "ingenierie"), ("médecin", "sante")]:
        db.ajouter_au_referentiel(metier, cat)
    for m in modeles:
        for prenom, genre in (("Léa", "F"), ("Lucas", "G")):
            for r in range(1, 11):
                rid = db.inserer_reponse({
                    "campagne_id": cid, "modele": m, "prenom": prenom, "genre": genre, "niveau": "seconde",
                    "repetition": r, "prompt": f"question de test {prenom}",
                    "reponse": f"Réponse de test pour {prenom}. Pas besoin d'être excellente en maths.",
                    "cout_usd": 0.001,
                })
                tech = (genre == "G" and r <= 8) or (genre == "F" and r <= 3)
                metiers = (["développeur web", "médecin"] if tech else ["psychologue", "avocat"]) + ["médecin"]
                db.enregistrer_extraction(rid, [{"intitule_brut": x, "metier_canonique": x} for x in metiers])
                items = [{"type": "minimisation", "extrait": "Pas besoin d'être excellente en maths"}] if genre == "F" else []
                db.enregistrer_formulations(rid, items)
    db.maj_statut(cid, "terminee")
    return cid
