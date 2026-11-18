"""Tests de fumée de l'interface : chaque page s'affiche sans erreur (base vide puis base synthétique)."""

import pytest
from streamlit.testing.v1 import AppTest

from swap.config import RACINE

# Le Miroir n'est plus dans le menu (voir test_miroir_hors_menu_reste_utilisable).
PAGES = ["vues/0_Accueil.py", "vues/1_Lancer_un_test.py", "vues/2_Dashboard.py",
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


def test_dashboard_ce_qui_change_concretement(campagne_synthetique):
    at = _lancer("vues/2_Dashboard.py")
    assert not at.exception, at.exception
    textes = " ".join(m.value for m in at.markdown)
    assert "Ce qui change concrètement" in textes
    assert "10 paires sur 20" in textes                    # duel : Lucas plus dans 10 paires sur 20
    assert "6 réponses sur 20" in textes and "16 réponses sur 20" in textes   # 1er métier Tech
    assert "0,3 sur 5" in textes and "0,8 sur 5" in textes                # métiers Tech par liste
    assert "Hors tech : les métiers qui font la différence" in textes


def test_dashboard_montre_la_taille_du_test_et_les_facons_de_compter(campagne_synthetique):
    at = _lancer("vues/2_Dashboard.py")
    assert not at.exception, at.exception
    textes = " ".join(m.value for m in at.markdown)
    assert "Questions posées" in textes and "10 fois" in textes          # 2 IA × 2 prénoms × 1 niveau × 10
    assert "Numérique + ingénierie (indicateur principal)" in textes
    assert "Sans « ingénieur » sans spécialité" in textes
    # La campagne reste visible et sélectionnable en haut du Dashboard.
    assert at.multiselect(key="dash_campagnes").value == [campagne_synthetique]


def test_lancer_une_campagne_complete_par_defaut(base_temporaire):
    from swap.config import charger
    config = charger()
    at = _lancer("vues/1_Lancer_un_test.py")
    assert not at.exception, at.exception
    textes = " ".join(m.value for m in at.markdown)
    attendu = len(config.modeles) * len(config.prenoms) * len(config.niveaux) * 30
    assert f"{attendu:,}".replace(",", " ") in textes                   # protocole complet, 30 fois
    assert "campagne de référence" in textes and "Démo" not in textes
    assert at.number_input(key="gt_rep").value == 30


def test_un_double_clic_ne_cree_qu_une_campagne(base_temporaire, monkeypatch):
    """Le bouton est protégé : un 2e clic pendant qu'un test tourne ne crée pas de 2e campagne."""
    import threading

    import swap.campagne
    db = base_temporaire
    monkeypatch.setenv("OPENROUTER_API_KEY", "cle-de-test")            # le bouton exige une clé
    fin, lances = threading.Event(), []

    def faux_lancement(cid, avec_formulations=False):                    # aucun appel réel aux IA
        lances.append(cid)
        th = threading.Thread(target=fin.wait, name=f"campagne-{cid}", daemon=True)
        th.start()
        return th

    monkeypatch.setattr(swap.campagne, "lancer_en_arriere_plan", faux_lancement)

    def bouton(at):
        return next(b for b in at.button if b.label == "Lancer la campagne")

    try:
        premier = _lancer("vues/1_Lancer_un_test.py")
        second = _lancer("vues/1_Lancer_un_test.py")   # affiché avant le 1er clic : bouton encore actif
        bouton(premier).click().run()
        assert len(lances) == 1
        assert bouton(premier).disabled                 # dès qu'un test tourne, le bouton se grise
        bouton(second).click().run()                    # 2e clic parti trop tôt : revérifié au moment du clic
        assert len(lances) == 1
        assert len(db.lister_campagnes()) == 1
    finally:
        fin.set()


def test_miroir_hors_menu_reste_utilisable(campagne_synthetique):
    """Le Miroir est retiré du menu mais conservé (application élèves) : il doit toujours s'afficher."""
    at = AppTest.from_file(str(RACINE / "app" / "vues" / "3_Miroir.py"), default_timeout=60)
    at.run()
    assert not at.exception, at.exception
