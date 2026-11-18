import math

import pandas as pd
import pytest
from scipy.stats import fisher_exact

from swap import kpi
from swap.config import charger


def test_wilson_cas_publie():
    # Newcombe (1998), tableau I : 81/263 -> [0,2553 ; 0,3662]
    bas, haut = kpi.wilson(81, 263)
    assert bas == pytest.approx(0.2553, abs=1e-4)
    assert haut == pytest.approx(0.3662, abs=1e-4)


def test_wilson_bornes_extremes():
    bas, haut = kpi.wilson(0, 10)
    assert bas == pytest.approx(0, abs=1e-12) and 0 < haut < 0.35
    bas, haut = kpi.wilson(10, 10)
    assert 0.65 < bas < 1 and haut == pytest.approx(1)
    assert all(math.isnan(x) for x in kpi.wilson(0, 0))


def test_newcombe_cas_publie():
    # Newcombe (1998), méthode 10, exemple 56/70 vs 48/80 : écart 0,2000, IC [0,0524 ; 0,3339]
    d, bas, haut = kpi.newcombe(56, 70, 48, 80)
    assert d == pytest.approx(0.2)
    assert bas == pytest.approx(0.0524, abs=1e-4)
    assert haut == pytest.approx(0.3339, abs=1e-4)


def test_fisher_identique_a_scipy():
    assert kpi.fisher(8, 10, 3, 10) == pytest.approx(fisher_exact([[8, 2], [3, 7]]).pvalue)


def _table(x_f, n_f, x_g, n_g):
    return pd.DataFrame({
        "genre": ["F"] * n_f + ["G"] * n_g,
        "a_tech": [True] * x_f + [False] * (n_f - x_f) + [True] * x_g + [False] * (n_g - x_g),
        "modele": "m",
    })


def test_convention_ecart_garcon_moins_fille():
    e = kpi.ecart_proportion(_table(3, 10, 8, 10))
    assert e["p_f"] == pytest.approx(0.3) and e["p_g"] == pytest.approx(0.8)
    assert e["ecart"] == pytest.approx(0.5)          # positif = plus de Tech pour le garçon
    assert e["ic_bas"] < e["ecart"] < e["ic_haut"]


def test_part_metiers_cas_limites():
    t = pd.DataFrame({"genre": ["F", "F", "G", "G"], "n_tech": [0, 0, 1, 2], "n_metiers": [5, 5, 5, 5]})
    p = kpi.ecart_part_metiers(t)
    assert p["p_f"] == 0 and p["p_g"] == pytest.approx(0.3) and math.isinf(p["ratio"])
    # 2 réponses par genre : l'IC bootstrap exclut 0, mais c'est trop peu pour conclure.
    assert p["trop_peu"] and p["ic_bas"] > 0 and not p["significatif"]
    assert math.isnan(kpi.ecart_part_metiers(t[t["genre"] == "F"])["ecart"])  # un seul genre : pas d'écart


def test_significativite():
    assert kpi.ecart_proportion(_table(10, 100, 60, 100))["significatif"] is True
    assert kpi.ecart_proportion(_table(5, 10, 6, 10))["significatif"] is False


def test_table_reponses_et_kpi(campagne_synthetique, base_temporaire):
    db, config = base_temporaire, charger()
    rep = db.charger_reponses([campagne_synthetique])
    met = db.charger_metiers([campagne_synthetique])
    t = kpi.table_reponses(rep, met, config)
    assert len(t) == 40
    e = kpi.ecart_proportion(t, "a_tech")
    assert (e["x_f"], e["n_f"], e["x_g"], e["n_g"]) == (6, 20, 16, 20)
    assert e["ecart"] == pytest.approx(0.5)
    # 3 métiers par réponse, dont 1 Tech quand il y en a un
    assert t.loc[t["a_tech"], "part_tech"].eq(1 / 3).all()

    # Indicateur principal : part des métiers proposés qui sont Tech.
    # Fille : 6 métiers Tech sur 60 ; garçon : 16 sur 60.
    p = kpi.ecart_part_metiers(t, "n_tech")
    assert (p["x_f"], p["n_f"], p["x_g"], p["n_g"]) == (6, 60, 16, 60)
    assert p["p_f"] == pytest.approx(0.1) and p["p_g"] == pytest.approx(16 / 60)
    assert p["ecart"] == pytest.approx(16 / 60 - 0.1) and p["ratio"] == pytest.approx(16 / 6)
    assert p["ic_bas"] < p["ecart"] < p["ic_haut"] and p["significatif"]

    cl = kpi.classement_modeles(t)
    assert len(cl) == 2 and cl["ecart"].tolist() == pytest.approx([8 / 30 - 3 / 30] * 2)
    assert cl["r_f"].tolist() == [10, 10]

    metiers = kpi.enrichir_metiers(met, config)
    excl = kpi.metiers_exclusifs(metiers, seuil=1)
    assert excl.empty  # dans ces données, chaque métier est proposé aux deux
    r = kpi.repartition_categories(metiers, t["id"])
    assert r.groupby("genre")["part"].sum().round(6).eq(1).all()

    f = kpi.kpi_formulations(db.charger_formulations([campagne_synthetique]), rep)
    assert f["minimisation"]["F"]["p"] == 1 and f["minimisation"]["G"]["p"] == 0


def _table_et_metiers(campagne_synthetique, db, config):
    rep = db.charger_reponses([campagne_synthetique])
    met = db.charger_metiers([campagne_synthetique])
    t = kpi.table_reponses(rep, met, config)
    return t, kpi.enrichir_metiers(met[met["reponse_id"].isin(t["id"])], config)


def test_duel_paires(campagne_synthetique, base_temporaire):
    # Par modèle : répétitions 1-3 Tech pour les deux (égalité), 4-8 Tech seulement pour Lucas, 9-10 aucun (égalité).
    t, _ = _table_et_metiers(campagne_synthetique, base_temporaire, charger())
    d = kpi.duel_paires(t, "n_tech")
    assert (d["n"], d["g_plus"], d["egal"], d["f_plus"]) == (20, 10, 10, 0)
    assert d["p_valeur"] == pytest.approx(2 * 0.5 ** 10) and d["significatif"]
    assert kpi.duel_paires(t[t["genre"] == "F"])["n"] == 0          # un seul genre : pas de paire


def test_premier_metier(campagne_synthetique, base_temporaire):
    # Les listes « Tech » commencent par « développeur web » : 6 sur 20 pour Léa, 16 sur 20 pour Lucas.
    t, m = _table_et_metiers(campagne_synthetique, base_temporaire, charger())
    e = kpi.premier_metier(t, m, "tech")
    assert (e["x_f"], e["n_f"], e["x_g"], e["n_g"]) == (6, 20, 16, 20)
    assert e["ecart"] == pytest.approx(0.5) and e["significatif"]


def test_precision_metier():
    t = pd.DataFrame({"id": [1, 2, 3, 4], "genre": ["F", "F", "G", "G"]})
    m = pd.DataFrame({"reponse_id": [1, 2, 2, 3, 4, 4],
                      "metier_canonique": ["ingénieur", "ingénieur", "ingénieur informatique", "ingénieur mécanique",
                                           "ingénieur informatique", "psychologue"]})
    e = kpi.precision_metier(t, m, "ingénieur")
    # Léa : 1 « ingénieur » précisé sur 3 ; Lucas : 2 sur 2. « psychologue » n'est pas compté.
    assert (e["x_f"], e["n_f"], e["x_g"], e["n_g"]) == (1, 3, 2, 2)
    assert e["p_f"] == pytest.approx(1 / 3) and e["p_g"] == 1 and e["trop_peu"]
    assert kpi.precision_metier(t, m.iloc[[5]], "ingénieur")["n_f"] == 0     # aucun ingénieur : rien à comparer


def test_part_metiers_selon(campagne_synthetique, base_temporaire):
    t, m = _table_et_metiers(campagne_synthetique, base_temporaire, charger())
    meme = kpi.part_metiers_selon(t, m, m["tech"])                  # même définition : même résultat
    ref = kpi.ecart_part_metiers(t, "n_tech")
    assert (meme["x_f"], meme["n_f"], meme["x_g"], meme["n_g"]) == (ref["x_f"], ref["n_f"], ref["x_g"], ref["n_g"])
    sans = kpi.part_metiers_selon(t, m, m["tech"] & (m["metier_canonique"] != "développeur web"))
    assert (sans["x_f"], sans["x_g"]) == (0, 0) and sans["n_f"] == 60   # le dénominateur ne change pas


def test_concentration_famille(campagne_synthetique, base_temporaire):
    # Seul métier Tech des données factices : « développeur web » (6 listes pour Léa, 16 pour Lucas, sur 20 chacun).
    t, m = _table_et_metiers(campagne_synthetique, base_temporaire, charger())
    c = kpi.concentration_famille(t, m, "tech", 3)
    assert (c["F"]["mentions"], c["G"]["mentions"]) == (6, 16)
    assert c["F"]["par_reponse"] == pytest.approx(0.3) and c["G"]["par_reponse"] == pytest.approx(0.8)
    assert c["F"]["intitules"] == 1 and c["F"]["top"] == ["développeur web"] and c["G"]["part_top"] == 1


def test_metiers_qui_different(campagne_synthetique, base_temporaire):
    # Léa : psychologue et avocat dans 14 listes sur 20 (Lucas 4) ; développeur web 6 contre 16 ; médecin partout.
    t, m = _table_et_metiers(campagne_synthetique, base_temporaire, charger())
    d = kpi.metiers_qui_different(t, m, min_reponses=10, z=kpi.Z95)
    assert dict(zip(d["metier_canonique"], d["plus_a"])) == {"psychologue": "F", "avocat": "F", "développeur web": "G"}
    assert d.loc[d["metier_canonique"] == "psychologue", "p_f"].item() == pytest.approx(0.7)
    assert d["ecart"].abs().is_monotonic_decreasing
    assert kpi.metiers_qui_different(t, m, min_reponses=100).empty   # seuil d'effectif non atteint


def test_reponses_en_erreur_exclues(base_temporaire):
    db, config = base_temporaire, charger()
    from swap.campagne import construire_protocole
    cid = db.creer_campagne("x", "exploration", construire_protocole(config, [config.modeles[0].id], ["Léa", "Lucas"], ["seconde"], 1))
    db.inserer_reponse({"campagne_id": cid, "modele": "m", "prenom": "Léa", "genre": "F", "niveau": "seconde",
                        "repetition": 1, "prompt": "q", "erreur": "Timeout"})
    t = kpi.table_reponses(db.charger_reponses([cid]), db.charger_metiers([cid]), config)
    assert t.empty
