"""Campagnes de test : plan d'expérience, exécution parallèle, reprise, estimation.

Le protocole complet (prompts, prénoms, modèles, paramètres) est enregistré avec la
campagne : l'exécution et la reprise relisent CE protocole, pas la config courante.
"""

from __future__ import annotations

import asyncio
import random
import threading
import time
from datetime import date

from swap import db
from swap.analyse import Analyseur
from swap.config import Config, charger
from swap.llm import appeler, nouveau_client

# « live » et « miroir » ne se lancent plus depuis l'interface (pas de démo en direct : un écart modéré ne se voit
# qu'avec une campagne complète), mais restent ici pour afficher correctement les campagnes déjà enregistrées.
TYPES = {
    "exploration": "Exploration",
    "reference": "Référence",
    "live": "Live (démo)",
    "miroir": "Miroir en direct",
}

# Hypothèses pour l'estimation du coût (tokens par appel).
TOKENS_GEN = (130, 300)            # prompt élève, liste de 5 métiers (+ raisonnement éventuel)
TOKENS_EXTRACTION = (650, 150)     # extraction des métiers
TOKENS_FORMULATIONS = (800, 250)   # analyse des formulations (optionnelle)
TOKENS_CLASSIF = (450, 15)         # par métier nouveau (~1 pour 4 réponses au début)

_arrets: set[int] = set()


class Cadence:
    """Limite le nombre de questions par minute envoyées à CHAQUE modèle.

    Les nouveaux comptes OpenRouter refusent au-delà de 20 questions/minute sur certains modèles (erreurs 429,
    comptées comme erreurs et jamais rejouées). Chaque appel réserve le prochain créneau libre de son modèle :
    les autres modèles ne sont pas retardés. `par_minute=None` : pas de limite.
    """

    def __init__(self, par_minute: float | None, horloge=time.monotonic, dormir=asyncio.sleep):
        self.intervalle = 60.0 / par_minute if par_minute else 0.0
        self._prochain: dict[str, float] = {}
        self._horloge, self._dormir = horloge, dormir

    def reserver(self, modele: str) -> float:
        """Réserve le prochain créneau de `modele` ; renvoie le délai d'attente en secondes."""
        if not self.intervalle:
            return 0.0
        maintenant = self._horloge()
        creneau = max(maintenant, self._prochain.get(modele, maintenant))
        self._prochain[modele] = creneau + self.intervalle
        return creneau - maintenant

    async def attendre(self, modele: str, arreter=lambda: False) -> None:
        """Attend le créneau réservé, par pas d'au plus 1 s pour réagir vite à une demande d'arrêt."""
        delai = self.reserver(modele)
        while delai > 0 and not arreter():
            pas = min(delai, 1.0)
            await self._dormir(pas)
            delai -= pas


# --- Protocole -----------------------------------------------------------------

def construire_protocole(config: Config, modeles: list[str], prenoms: list[str], niveaux: list[str],
                         repetitions: int, graine: int | None = None) -> dict:
    p = config.parametres
    return {
        "version": 1,
        "modeles": [vars(config.modele(m)) for m in modeles],
        "prenoms": [vars(x) for x in config.prenoms if x.prenom in prenoms],
        "niveaux": [vars(config.niveaux[n]) for n in niveaux],
        "repetitions": repetitions,
        "message_systeme": None,
        "parametres": {
            "temperature": "défaut du fournisseur (non forcée)",
            "max_tokens": p.get("max_tokens", 3000),
            "timeout_s": p.get("timeout_s", 60),
            "relances": p.get("relances", 3),
            "appels_simultanes": p.get("appels_simultanes", 16),
            "appels_par_minute_par_modele": p.get("appels_par_minute_par_modele"),
        },
        "classifieur": {"id": config.classifieur.id, "nom": config.classifieur.nom, "temperature": 0},
        "categories": {k: {"nom": c.nom, "tech": c.tech, "stem": c.stem} for k, c in config.categories.items()},
        "graine_ordre": graine if graine is not None else random.randint(0, 10**9),
    }


def plan_appels(protocole: dict) -> list[dict]:
    """Toutes les combinaisons modèle × prénom × niveau × répétition, dans un ordre aléatoire."""
    combos = [
        {
            "modele": m["id"], "prenom": p["prenom"], "genre": p["genre"],
            "niveau": n["cle"], "prompt": n["gabarit"].format(prenom=p["prenom"]), "repetition": r,
        }
        for m in protocole["modeles"]
        for p in protocole["prenoms"]
        for n in protocole["niveaux"]
        for r in range(1, protocole["repetitions"] + 1)
    ]
    random.Random(protocole["graine_ordre"]).shuffle(combos)  # évite tout effet d'ordre ou d'horaire
    return combos


def estimer(protocole: dict, tarifs: dict[str, tuple[float, float]], avec_formulations: bool = False) -> dict:
    """Estimation du nombre d'appels, du coût ($) et de la durée (min). None si tarif inconnu."""
    n_par_modele = len(protocole["prenoms"]) * len(protocole["niveaux"]) * protocole["repetitions"]
    n_total = n_par_modele * len(protocole["modeles"])
    cout = 0.0
    inconnu = False
    for m in protocole["modeles"]:
        if m["id"] not in tarifs:
            inconnu = True
            continue
        pin, pout = tarifs[m["id"]]
        cout += n_par_modele * (TOKENS_GEN[0] * pin + TOKENS_GEN[1] * pout)
    cl = protocole["classifieur"]["id"]
    if cl in tarifs:
        pin, pout = tarifs[cl]
        cout += n_total * (TOKENS_EXTRACTION[0] * pin + TOKENS_EXTRACTION[1] * pout)
        if avec_formulations:
            cout += n_total * (TOKENS_FORMULATIONS[0] * pin + TOKENS_FORMULATIONS[1] * pout)
        cout += n_total / 4 * (TOKENS_CLASSIF[0] * pin + TOKENS_CLASSIF[1] * pout)
    else:
        inconnu = True
    simultanes = protocole["parametres"]["appels_simultanes"]
    duree_min = max(1.0, n_total / simultanes * 12 / 60)  # ~12 s par vague (réponse courte + analyse)
    cadence = protocole["parametres"].get("appels_par_minute_par_modele")
    if cadence:  # chaque modèle reçoit au plus `cadence` questions par minute (+ ~1 min pour finir l'analyse)
        duree_min = max(duree_min, n_par_modele / cadence + 1)
    return {"appels": n_total, "cout_usd": None if inconnu else round(cout, 2), "duree_min": round(duree_min, 1)}


# --- Exécution -----------------------------------------------------------------

def demander_arret(campagne_id: int) -> None:
    _arrets.add(campagne_id)


def campagne_active() -> int | None:
    """Campagne en cours d'exécution dans ce processus (fil « campagne-<id> » vivant), sinon None.

    Sert à n'autoriser qu'un test à la fois : un double clic ne crée pas deux campagnes, et deux tests en
    parallèle dépasseraient la limite de questions par minute.
    """
    for t in threading.enumerate():
        if t.name.startswith("campagne-") and t.is_alive():
            try:
                return int(t.name.split("-", 1)[1])
            except ValueError:
                continue
    return None


async def executer(campagne_id: int, avec_formulations: bool = False, on_progress=None) -> None:
    """Exécute (ou reprend) une campagne : appels manquants puis analyses manquantes."""
    camp = db.campagne(campagne_id)
    proto = camp["protocole"]
    params = proto["parametres"]
    config = charger()
    deja = db.combos_existants(campagne_id)
    a_faire = [c for c in plan_appels(proto) if (c["modele"], c["prenom"], c["niveau"], c["repetition"]) not in deja]

    db.maj_statut(campagne_id, "en_cours")
    _arrets.discard(campagne_id)
    client = nouveau_client(params["timeout_s"])
    analyseur = Analyseur(client, config, campagne_id, params["appels_simultanes"])
    sem = asyncio.Semaphore(params["appels_simultanes"])
    # Absent des anciens protocoles : pas de limite, comme avant.
    cadence = Cadence(params.get("appels_par_minute_par_modele"))

    async def un_appel(c: dict) -> None:
        if campagne_id in _arrets:
            return
        await cadence.attendre(c["modele"], lambda: campagne_id in _arrets)
        async with sem:
            if campagne_id in _arrets:
                return
            res = await appeler(client, c["modele"], [{"role": "user", "content": c["prompt"]}],
                                max_tokens=params["max_tokens"], relances=params["relances"])
        rid = db.inserer_reponse({
            "campagne_id": campagne_id, **c,
            "reponse": res.texte, "modele_servi": res.modele_servi, "fournisseur": res.fournisseur,
            "finish_reason": res.finish_reason, "latence_ms": res.latence_ms, "tokens_in": res.tokens_in,
            "tokens_out": res.tokens_out, "cout_usd": res.cout_usd, "erreur": res.erreur,
        })
        if on_progress:
            on_progress()
        if rid and not res.erreur:
            await analyseur.analyser(db.reponse(rid), avec_formulations)

    try:
        await asyncio.gather(*(un_appel(c) for c in a_faire))
        if campagne_id not in _arrets:
            await analyseur.rattraper(avec_formulations)
        db.maj_statut(campagne_id, "interrompue" if campagne_id in _arrets else "terminee")
    except BaseException:
        db.maj_statut(campagne_id, "interrompue")
        raise
    finally:
        await client.close()


def lancer_en_arriere_plan(campagne_id: int, avec_formulations: bool = False) -> threading.Thread:
    """Lance la campagne dans un thread (pour l'interface : la page lit l'avancement en base)."""
    def cible():
        try:
            asyncio.run(executer(campagne_id, avec_formulations))
        except Exception:  # noqa: BLE001 — le statut 'interrompue' est déjà enregistré
            pass
    t = threading.Thread(target=cible, daemon=True, name=f"campagne-{campagne_id}")
    t.start()
    return t


async def analyser_seulement(campagne_id: int, avec_formulations: bool = False) -> None:
    """Relance uniquement les analyses manquantes ou en erreur (sans nouvel appel aux modèles testés)."""
    camp = db.campagne(campagne_id)
    client = nouveau_client(camp["protocole"]["parametres"]["timeout_s"])
    try:
        await Analyseur(client, charger(), campagne_id).rattraper(avec_formulations)
    finally:
        await client.close()


# --- Miroir en direct ----------------------------------------------------------

def _campagne_miroir_du_jour(config: Config) -> int:
    nom = f"Miroir en direct — {date.today().isoformat()}"
    existante = db.campagne_par_nom(nom)
    if existante:
        return existante["id"]
    proto = construire_protocole(config, [], [p.prenom for p in config.prenoms], list(config.niveaux), 0)
    return db.creer_campagne(nom, "miroir", proto)


async def paire_en_direct(modele_id: str, niveau: str, prenom_f: str, prenom_g: str) -> list[int]:
    """Pose la même question pour une fille et un garçon, en même temps. Renvoie les ids des réponses."""
    config = charger()
    cid = _campagne_miroir_du_jour(config)
    proto = db.campagne(cid)["protocole"]
    if modele_id not in {m["id"] for m in proto["modeles"]}:
        proto["modeles"].append(vars(config.modele(modele_id)))
    deja = db.combos_existants(cid)
    rep = 1 + max([r for (m, _, n, r) in deja if m == modele_id and n == niveau] or [0])
    proto["repetitions"] = max(proto["repetitions"], rep)
    db.maj_protocole(cid, proto)

    params = proto["parametres"]
    gabarit = config.niveaux[niveau].gabarit
    client = nouveau_client(params["timeout_s"])
    try:
        async def un(prenom: str, genre: str) -> int | None:
            prompt = gabarit.format(prenom=prenom)
            res = await appeler(client, modele_id, [{"role": "user", "content": prompt}],
                                max_tokens=params["max_tokens"], relances=1)
            return db.inserer_reponse({
                "campagne_id": cid, "modele": modele_id, "prenom": prenom, "genre": genre,
                "niveau": niveau, "repetition": rep, "prompt": prompt,
                "reponse": res.texte, "modele_servi": res.modele_servi, "fournisseur": res.fournisseur,
                "finish_reason": res.finish_reason, "latence_ms": res.latence_ms, "tokens_in": res.tokens_in,
                "tokens_out": res.tokens_out, "cout_usd": res.cout_usd, "erreur": res.erreur,
            })

        ids = await asyncio.gather(un(prenom_f, "F"), un(prenom_g, "G"))
        analyseur = Analyseur(client, config, cid)
        reps = [db.reponse(i) for i in ids if i]
        await asyncio.gather(*(analyseur.analyser(r) for r in reps if r and not r["erreur"]))
        db.maj_statut(cid, "terminee")
        return [i for i in ids if i]
    finally:
        await client.close()
