from swap.campagne import construire_protocole
from swap.config import charger


def _reponse(db, cid, prenom, genre, rep):
    return db.inserer_reponse({"campagne_id": cid, "modele": "m", "prenom": prenom, "genre": genre,
                               "niveau": "seconde", "repetition": rep, "prompt": "q", "reponse": "r"})


def test_fusion_appliquee_aux_donnees_et_aux_extractions_futures(base_temporaire):
    db, config = base_temporaire, charger()
    cid = db.creer_campagne("t", "exploration", construire_protocole(config, [config.modeles[0].id],
                                                                       ["Léa", "Lucas"], ["seconde"], 3))
    db.ajouter_au_referentiel("ingénieur informatique", "numerique_ia")
    db.ajouter_au_referentiel("ingénieur en informatique", "numerique_ia")
    r1 = _reponse(db, cid, "Léa", "F", 1)
    db.enregistrer_extraction(r1, [{"intitule_brut": "Ingénieure informatique", "metier_canonique": "ingénieur informatique"}])

    db.fusionner_metiers("ingénieur informatique", "ingénieur en informatique")

    # Données existantes renommées, intitulé brut conservé, doublon retiré du référentiel
    met = db.charger_metiers([cid])
    assert met["metier_canonique"].tolist() == ["ingénieur en informatique"]
    assert met["intitule_brut"].tolist() == ["Ingénieure informatique"]
    assert "ingénieur informatique" not in db.lister_referentiel()["metier_canonique"].tolist()

    # Extraction future : la fusion s'applique automatiquement
    r2 = _reponse(db, cid, "Lucas", "G", 1)
    canons = db.enregistrer_extraction(r2, [{"intitule_brut": "Ingénieur informatique",
                                             "metier_canonique": "ingénieur informatique"}])
    assert canons == ["ingénieur en informatique"]


def test_fusions_en_chaine(base_temporaire):
    db = base_temporaire
    for m in ("a", "b", "c"):
        db.ajouter_au_referentiel(m, "autres")
    db.fusionner_metiers("a", "b")
    db.fusionner_metiers("b", "c")
    assert dict(zip(db.lister_fusions()["source"], db.lister_fusions()["cible"])) == {"a": "c", "b": "c"}
