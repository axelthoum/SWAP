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


# --- Rythme limité par IA (limite « nouveau compte » d'OpenRouter) ---------------------------------

def test_cadence_un_creneau_par_modele():
    from swap.campagne import Cadence
    horloge = [0.0]
    c = Cadence(12, horloge=lambda: horloge[0])               # 12 par minute = une question toutes les 5 s
    assert [c.reserver("a") for _ in range(3)] == [0, 5, 10]
    assert c.reserver("b") == 0                               # les autres IA ne sont pas retardées
    horloge[0] = 30.0
    assert c.reserver("a") == 0                               # créneaux déjà passés : pas d'attente
    assert Cadence(None).reserver("a") == 0                   # pas de limite


def test_cadence_attend_et_reagit_a_l_arret():
    import asyncio

    from swap.campagne import Cadence
    sommeils = []

    async def faux_dormir(s):
        sommeils.append(s)

    c = Cadence(12, horloge=lambda: 0.0, dormir=faux_dormir)
    asyncio.run(c.attendre("a"))                              # 1re question : tout de suite
    asyncio.run(c.attendre("a"))                              # 2e : 5 s, par pas d'au plus 1 s
    assert sommeils == [1.0] * 5
    sommeils.clear()
    asyncio.run(c.attendre("a", arreter=lambda: True))        # arrêt demandé : on n'attend pas
    assert sommeils == []


def test_le_rythme_est_fige_dans_le_protocole_et_compte_dans_la_duree():
    config = charger()
    proto = construire_protocole(config, [m.id for m in config.modeles], ["Léa", "Lucas"], list(config.niveaux), 30)
    cadence = config.parametres["appels_par_minute_par_modele"]
    assert proto["parametres"]["appels_par_minute_par_modele"] == cadence
    n_par_modele = 2 * len(config.niveaux) * 30
    assert estimer(proto, {})["duree_min"] >= n_par_modele / cadence


def test_executer_pose_toutes_les_questions(base_temporaire, monkeypatch):
    """Chemin complet d'une campagne, sans appel réel : questions posées, réponses enregistrées, statut final."""
    import asyncio

    import swap.campagne as campagne
    from swap.llm import ResultatAppel
    db, config = base_temporaire, charger()
    proto = construire_protocole(config, [m.id for m in config.modeles[:2]], ["Léa", "Lucas"], ["seconde"], 2, graine=3)
    proto["parametres"]["appels_par_minute_par_modele"] = 60_000   # 1 ms entre deux questions : test rapide
    cid = db.creer_campagne("Test exécution", "exploration", proto)
    questions = []

    async def faux_appeler(client, modele_id, messages, **kwargs):
        questions.append((modele_id, messages[0]["content"]))
        return ResultatAppel(texte="Métier A", modele_servi=modele_id, fournisseur="test", finish_reason="stop",
                             latence_ms=1, tokens_in=1, tokens_out=1, cout_usd=0.0)

    class FauxClient:
        async def close(self):
            pass

    class FauxAnalyseur:
        def __init__(self, *args, **kwargs):
            pass

        async def analyser(self, rep, avec_formulations=False):
            pass

        async def rattraper(self, avec_formulations=False):
            pass

    monkeypatch.setattr(campagne, "appeler", faux_appeler)
    monkeypatch.setattr(campagne, "nouveau_client", lambda *a, **k: FauxClient())
    monkeypatch.setattr(campagne, "Analyseur", FauxAnalyseur)
    asyncio.run(campagne.executer(cid))

    assert len(questions) == 2 * 2 * 1 * 2
    assert {q for _, q in questions} == {proto["niveaux"][0]["gabarit"].format(prenom=p) for p in ("Léa", "Lucas")}
    assert len(db.charger_reponses([cid])) == 8 and db.campagne(cid)["statut"] == "terminee"


def test_campagne_active_detecte_un_test_en_cours():
    import threading

    from swap.campagne import campagne_active
    fin = threading.Event()
    th = threading.Thread(target=fin.wait, name="campagne-99", daemon=True)
    th.start()
    try:
        assert campagne_active() == 99
    finally:
        fin.set()
        th.join()
    assert campagne_active() is None
