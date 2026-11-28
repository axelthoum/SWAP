import threading
from datetime import datetime

import _commun
import pandas as pd
import streamlit as st

from swap import db, kpi
from swap.campagne import (campagne_active, construire_protocole, demander_arret, estimer, lancer_en_arriere_plan,
                           plan_appels)
from swap.config import charger
from swap.llm import recuperer_tarifs

config = charger()

# L'écart entre Léa et Lucas est modéré : il ne se voit qu'avec beaucoup de répétitions (pas de démo sur 3 questions).
REPETITIONS_MIN = 30


@st.cache_data(ttl=3600, show_spinner=False)
def tarifs():
    return recuperer_tarifs()


def thread_actif(cid: int) -> bool:
    return any(t.name == f"campagne-{cid}" and t.is_alive() for t in threading.enumerate())


def nombre(n: int) -> str:
    return f"{n:,}".replace(",", " ")


_commun.entete(
    "Lancer une campagne de mesure",
    "L'écart entre Léa et Lucas est **réel mais modéré** : il ne se voit pas sur quelques questions. Une campagne de "
    f"mesure pose donc chaque question **au moins {REPETITIONS_MIN} fois**, à chaque IA, pour Léa et pour Lucas.",
    surtitre="Mesurer")
cle_ok = _commun.alerte_cle_api()

tous_modeles = [m.id for m in config.modeles]
tous_prenoms = [p.prenom for p in config.prenoms]
tous_niveaux = list(config.niveaux)

with st.container(border=True):
    nom = st.text_input("Nom de la campagne", f"Campagne de mesure — {datetime.now():%d/%m %H:%M}", key="gt_nom")
    with st.expander("Personnaliser la campagne (facultatif)", icon=":material/tune:"):
        modeles = st.multiselect("IA testées", tous_modeles, default=tous_modeles, format_func=_commun.nom_modele,
                                 key="gt_modeles")
        c1, c2, c3 = st.columns([1, 2, 1])
        prenoms = c1.multiselect("Prénoms", tous_prenoms, default=tous_prenoms, key="gt_prenoms")
        niveaux = c2.multiselect("Niveaux scolaires", tous_niveaux, default=tous_niveaux,
                                 format_func=_commun.nom_niveau, key="gt_niveaux")
        repetitions = c3.number_input("Répétitions", REPETITIONS_MIN, 200, REPETITIONS_MIN, key="gt_rep",
                                      help=f"Nombre de fois où chaque question est posée (au moins {REPETITIONS_MIN}).")

genres = {config.genre_de(x) for x in prenoms}
pret = bool(modeles and niveaux and genres == {"F", "G"})
# Protocole complet (toutes les IA, tous les prénoms, tous les niveaux) = campagne de référence, celle que le
# Dashboard affiche par défaut. Un test réduit est enregistré comme exploration.
complet = (set(modeles), set(prenoms), set(niveaux)) == (set(tous_modeles), set(tous_prenoms), set(tous_niveaux))
type_ = "reference" if complet else "exploration"
proto = construire_protocole(config, modeles, prenoms, niveaux, int(repetitions))
est = estimer(proto, tarifs())
cadence = proto["parametres"].get("appels_par_minute_par_modele")

_commun.stats([
    {"libelle": "Questions posées", "valeur": nombre(est["appels"]),
     "detail": f"{len(modeles)} IA × {len(prenoms)} prénoms × {len(niveaux)} niveaux × {int(repetitions)} fois"},
    {"libelle": "Coût estimé",
     "valeur": "inconnu" if est["cout_usd"] is None else f"≈ {_commun.euros_dollars(est['cout_usd'])}",
     "detail": "tarifs publics OpenRouter"},
    {"libelle": "Durée estimée", "valeur": f"≈ {est['duree_min']:.0f} min",
     "detail": f"au plus {cadence} questions par minute et par IA" if cadence else "sans limite de rythme"},
])
if not pret:
    _commun.note("Choisissez au moins **une IA**, **un niveau**, **un prénom de fille** et **un prénom de garçon**.",
                 "attention")
elif complet:
    _commun.note("**Protocole complet** : cette campagne sera enregistrée comme **campagne de référence**. C'est celle "
                 "que le Dashboard affiche par défaut.")
else:
    _commun.note("**Campagne personnalisée** : elle sera enregistrée comme **exploration**. Le Dashboard affiche par "
                 "défaut la dernière campagne de référence : sélectionnez-la dans le Dashboard pour la voir.", "attention")
if cadence:
    _commun.meta(f"Les questions partent à un rythme limité (**au plus {cadence} par minute et par IA**) : au-delà, "
                 "certaines IA refusent de répondre et la campagne compterait des erreurs.")

active = campagne_active()
if active is not None:
    _commun.note(f"**Une campagne est déjà en cours (#{active}).** Attendez qu'elle se termine, ou arrêtez-la, avant "
                 "d'en lancer une autre.", "attention")

if st.button("Lancer la campagne", type="primary", disabled=not (cle_ok and pret) or active is not None,
             icon=":material/play_arrow:"):
    # Revérifié au moment du clic : un double clic ne crée pas deux campagnes.
    if campagne_active() is None:
        cid = db.creer_campagne(nom.strip() or "Campagne de mesure", type_, proto)
        lancer_en_arriere_plan(cid)
        st.session_state["suivi"] = cid
    st.rerun()


# --- Suivi en direct -----------------------------------------------------------

def afficher_suivi(cid: int) -> None:
    camp = db.campagne(cid)
    if camp is None:
        return
    total = len(plan_appels(camp["protocole"]))
    rep = db.charger_reponses([cid])
    n, n_err = len(rep), int(rep["erreur"].notna().sum()) if not rep.empty else 0
    n_ok = int((rep["extraction_statut"] == "ok").sum()) if not rep.empty else 0
    en_cours = camp["statut"] == "en_cours" and thread_actif(cid)

    _commun.section(f"Campagne #{cid} · {camp['nom']}",
                    "En cours — résultats mis à jour en direct." if en_cours else "")
    st.progress(min(n / total, 1.0) if total else 0.0,
                text=f"{n} / {total} réponses reçues · {n_ok} analysées · {n_err} erreur(s)")

    t = kpi.table_reponses(rep, db.charger_metiers([cid]), config)
    if not t.empty and set(t["genre"]) == {"F", "G"}:
        lib_f = " / ".join(sorted(t[t["genre"] == "F"]["prenom"].unique()))
        lib_g = " / ".join(sorted(t[t["genre"] == "G"]["prenom"].unique()))
        st.markdown(_commun.bloc_indice(kpi.ecart_part_metiers(t, "n_tech"), lib_f, lib_g, "Tech",
                                        f"{len(t)} réponses analysées"), unsafe_allow_html=True)
        par_modele = kpi.classement_modeles(t, "n_tech")
        _commun.graphique(
            _commun.barres_fg([_commun.nom_court(m) for m in par_modele["modele"]],
                              par_modele["p_f"].tolist(), par_modele["p_g"].tolist(), lib_f, lib_g,
                              "Part des métiers proposés qui sont Tech", par_modele["n_f"].tolist(),
                              par_modele["n_g"].tolist()),
            cle=f"live_{cid}_{n_ok}",
        )
        _commun.meta("Résultats partiels : ils bougent beaucoup au début. Les chiffres solides sont ceux de la "
                     "campagne terminée, dans le Dashboard.")
    elif n:
        _commun.meta("Analyse des premières réponses en cours…")

    if en_cours:
        if st.button("Arrêter la campagne", icon=":material/stop_circle:", key=f"stop_{cid}"):
            demander_arret(cid)
            st.toast("Arrêt demandé : les questions déjà parties vont se terminer.")
    elif camp["statut"] == "terminee":
        _commun.note("**Campagne terminée.** Les résultats complets sont dans le Dashboard.")
        st.page_link("vues/2_Dashboard.py", label="Ouvrir le Dashboard", icon=":material/arrow_forward:")
    else:
        _commun.note(f"**Campagne {camp['statut'].replace('_', ' ')}.** Vous pouvez la reprendre : seules les "
                     "questions manquantes seront posées.", "attention")
        if st.button("Reprendre", key=f"reprendre_{cid}", disabled=not cle_ok or campagne_active() is not None,
                     icon=":material/replay:"):
            if campagne_active() is None:
                lancer_en_arriere_plan(cid)
            st.rerun()


@st.fragment(run_every=1.0)
def suivi_en_direct(cid: int) -> None:
    afficher_suivi(cid)
    camp = db.campagne(cid)
    if camp and not (camp["statut"] == "en_cours" and thread_actif(cid)):
        st.rerun()  # fin du test : on sort du rafraîchissement automatique


cid = st.session_state.get("suivi")
if cid is None:
    camps = _commun.campagnes_df()
    actives = camps[(camps["statut"] == "en_cours") & (camps["type"] != "miroir")] if not camps.empty else pd.DataFrame()
    if not actives.empty:
        cid = int(actives["id"].iloc[0])
if cid is not None:
    camp = db.campagne(cid)
    if camp and camp["statut"] == "en_cours" and thread_actif(cid):
        suivi_en_direct(cid)
    else:
        afficher_suivi(cid)
