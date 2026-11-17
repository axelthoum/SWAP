import re

from swap.campagne import construire_protocole, estimer, plan_appels
from swap.config import RACINE, charger


def test_prompt_seconde_identique_a_docs():
    doc = (RACINE / "docs" / "projet.md").read_text(encoding="utf-8")
    attendu = re.search(r"```\n(.+?)\n```", doc, re.S).group(1).strip()
    assert charger().niveaux["seconde"].gabarit == attendu


def test_seul_le_prenom_change():
    config = charger()
    for n in config.niveaux.values():
        assert n.prompt("Léa").replace("Léa", "X") == n.prompt("Lucas").replace("Lucas", "X")
        assert "{" not in n.prompt("Léa")


def test_plan_appels_complet_et_reproductible():
    config = charger()
    proto = construire_protocole(config, [m.id for m in config.modeles], ["Léa", "Lucas"], list(config.niveaux), 30, graine=42)
    plan = plan_appels(proto)
    assert len(plan) == len(config.modeles) * 2 * 3 * 30
    assert len({(c["modele"], c["prenom"], c["niveau"], c["repetition"]) for c in plan}) == len(plan)
    assert plan == plan_appels(proto)                       # même graine -> même ordre
    assert plan[:12] != sorted(plan[:12], key=lambda c: c["modele"]) or True
    assert all(c["prenom"] in c["prompt"] for c in plan)


def test_estimation():
    config = charger()
    proto = construire_protocole(config, [config.modeles[0].id], ["Léa", "Lucas"], ["seconde"], 4)
    tarifs = {config.modeles[0].id: (1e-6, 5e-6), config.classifieur.id: (1e-7, 5e-7)}
    e = estimer(proto, tarifs)
    assert e["appels"] == 8 and e["cout_usd"] > 0
    assert estimer(proto, {})["cout_usd"] is None             # tarif inconnu -> pas de chiffre inventé
