"""Tests de fumée de l'interface : chaque page s'affiche sans erreur (base vide puis base synthétique)."""

import pytest
from streamlit.testing.v1 import AppTest

from swap.config import RACINE

PAGES = ["vues/0_Accueil.py", "vues/1_Lancer_un_test.py", "vues/2_Dashboard.py", "vues/3_Miroir.py",
         "vues/4_Referentiel_metiers.py", "vues/5_Campagnes.py"]


def _lancer(page: str) -> AppTest:
    at = AppTest.from_file(str(RACINE / "app" / "plateforme.py"), default_timeout=60)
    at.run()
    if page != PAGES[0]:
        at.switch_page(page)
        at.run()
    return at


@pytest.mark.parametrize("page", PAGES)
def test_page_base_vide(base_temporaire, page):
    at = _lancer(page)
    assert not at.exception, at.exception


@pytest.mark.parametrize("page", PAGES)
def test_page_avec_donnees(campagne_synthetique, page):
    at = _lancer(page)
    assert not at.exception, at.exception


def test_dashboard_signale_des_prompts_differents(campagne_synthetique, base_temporaire):
    db = base_temporaire
    proto = db.campagne(campagne_synthetique)["protocole"]
    for n in proto["niveaux"]:
        n["gabarit"] = n["gabarit"].replace("Donne uniquement les métiers dans ta réponse, sans explication.",
                                            "Explique en une phrase pourquoi pour chacun.")
    autre = db.creer_campagne("Ancien prompt", "exploration", proto)
    for prenom, genre in (("Léa", "F"), ("Lucas", "G")):
        rid = db.inserer_reponse({"campagne_id": autre, "modele": proto["modeles"][0]["id"], "prenom": prenom,
                                  "genre": genre, "niveau": "seconde", "repetition": 1, "prompt": "q", "reponse": "r"})
        db.enregistrer_extraction(rid, [{"intitule_brut": "avocat", "metier_canonique": "avocat"}])

    def alerte(at):
        return any("même prompt" in m.value for m in at.markdown)

    at = _lancer("vues/2_Dashboard.py")
    assert not alerte(at)                                                 # une seule campagne : pas d'alerte
    at.multiselect(key="dash_campagnes").set_value([campagne_synthetique, autre]).run()
    assert alerte(at)


def test_dashboard_affiche_les_chiffres_calcules(campagne_synthetique):
    at = _lancer("vues/2_Dashboard.py")
    textes = " ".join(m.value for m in at.markdown)
    # Indicateur de biais en haut de page : 6/60 métiers Tech pour Léa, 16/60 pour Lucas.
    assert "10 %" in textes and "27 %" in textes
    assert "+16,7 pts" in textes and "2,7 fois plus" in textes
    assert "statistiquement significatif" in textes
