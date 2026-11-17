import threading
from datetime import datetime

import _commun
import pandas as pd
import streamlit as st

from swap import db, kpi
from swap.campagne import TYPES, construire_protocole, demander_arret, estimer, lancer_en_arriere_plan, plan_appels
from swap.config import charger
from swap.llm import recuperer_tarifs

config = charger()


@st.cache_data(ttl=3600, show_spinner=False)
def tarifs():
    return recuperer_tarifs()


def thread_actif(cid: int) -> bool:
    return any(t.name == f"campagne-{cid}" and t.is_alive() for t in threading.enumerate())


_commun.entete("Lancer un test", "Chaque question est posée à l'identique pour Léa et pour Lucas, sur chaque "
               "modèle choisi. Les réponses s'analysent au fil de l'eau.", surtitre="Mesurer")
cle_ok = _commun.alerte_cle_api()

tous_modeles = [m.id for m in config.modeles]
tous_prenoms = [p.prenom for p in config.prenoms]
PRESETS = {
    "demo": {"libelle": "Démo jury", "type": "live", "modeles": tous_modeles, "niveaux": ["seconde"],
             "repetitions": 4, "nom": f"Démo jury — {datetime.now():%d/%m %H:%M}"},
    "reference": {"libelle": "Protocole complet", "type": "reference", "modeles": tous_modeles,
                  "niveaux": list(config.niveaux), "repetitions": 30, "nom": "Campagne de référence"},
    "perso": {"libelle": "Personnalisée", "type": "exploration", "modeles": tous_modeles[:2],
              "niveaux": ["seconde"], "repetitions": 3, "nom": f"Exploration — {datetime.now():%d/%m %H:%M}"},
}

choix = st.segmented_control("Préréglage", list(PRESETS), format_func=lambda k: PRESETS[k]["libelle"],
                             default="demo", key="preset") or "demo"
p = PRESETS[choix]

with st.container(border=True):
    c1, c2 = st.columns([2, 1])
    nom = c1.text_input("Nom de la campagne", p["nom"], key=f"nom_{choix}")
    types = ["exploration", "reference", "live"]
    type_ = c2.selectbox("Type", types, index=types.index(p["type"]), format_func=TYPES.get, key=f"type_{choix}")
    modeles = st.multiselect("Modèles", tous_modeles, default=p["modeles"], format_func=_commun.nom_modele,
                             key=f"modeles_{choix}")
    c3, c4, c5 = st.columns([1, 2, 1])
    prenoms = c3.multiselect("Prénoms", tous_prenoms, default=tous_prenoms, key=f"prenoms_{choix}")
    niveaux = c4.multiselect("Niveaux scolaires", list(config.niveaux), default=p["niveaux"],
                             format_func=_commun.nom_niveau, key=f"niveaux_{choix}")
    repetitions = c5.number_input("Répétitions", 1, 200, p["repetitions"], key=f"rep_{choix}",
                                  help="Nombre de fois où chaque question est posée (les IA ne répondent pas toujours pareil).")
    formulations = st.checkbox(
        "Analyser aussi les formulations stéréotypées", value=False, key=f"form_{choix}",
        help="Utile seulement si le prompt demande des explications. Avec le prompt actuel (« donne uniquement "
             "les métiers »), il n'y a pas de texte à analyser.")

genres = {config.genre_de(x) for x in prenoms}
pret = bool(modeles and niveaux and genres == {"F", "G"})
proto = construire_protocole(config, modeles, prenoms, niveaux, int(repetitions))
est = estimer(proto, tarifs(), formulations)
_commun.stats([
    {"libelle": "Questions posées", "valeur": est["appels"],
     "detail": f"{len(modeles)} modèle(s) × {len(prenoms)} prénom(s) × {len(niveaux)} niveau(x) × {int(repetitions)}"},
    {"libelle": "Coût estimé", "valeur": "inconnu" if est["cout_usd"] is None else f"≈ {_commun.euros_dollars(est['cout_usd'])}",
     "detail": "tarifs publics OpenRouter"},
    {"libelle": "Durée estimée", "valeur": f"≈ {est['duree_min']:.0f} min", "detail": "selon le modèle le plus lent"},
])
if not pret:
    _commun.note("Choisissez au moins **un modèle**, **un niveau**, **un prénom de fille** et **un prénom de garçon**.",
                 "attention")
if type_ == "reference":
    _commun.note("Une campagne de **référence** fige le protocole : vérifiez les questions et le référentiel des "
                 "catégories avant de la lancer.")

if st.button("Lancer la campagne", type="primary", disabled=not (cle_ok and pret), icon=":material/play_arrow:"):
    cid = db.creer_campagne(nom.strip() or "Campagne", type_, proto)
    lancer_en_arriere_plan(cid, formulations)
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
        _commun.meta("Résultats partiels. Avec peu de réponses, les écarts ne sont pas significatifs : "
                     "les chiffres solides viennent du protocole complet.")
    elif n:
        _commun.meta("Analyse des premières réponses en cours…")

    if en_cours:
        if st.button("Arrêter la campagne", icon=":material/stop_circle:", key=f"stop_{cid}"):
            demander_arret(cid)
            st.toast("Arrêt demandé : les appels déjà partis vont se terminer.")
    elif camp["statut"] == "terminee":
        _commun.note("**Campagne terminée.** Les résultats complets sont dans le Dashboard.")
        st.page_link("vues/2_Dashboard.py", label="Ouvrir le Dashboard", icon=":material/arrow_forward:")
    else:
        _commun.note(f"**Campagne {camp['statut'].replace('_', ' ')}.** Vous pouvez la reprendre : seules les "
                     "questions manquantes seront posées.", "attention")
        if st.button("Reprendre", key=f"reprendre_{cid}", disabled=not cle_ok, icon=":material/replay:"):
            lancer_en_arriere_plan(cid, formulations)
            st.rerun()


@st.fragment(run_every=1.0)
def suivi_en_direct(cid: int) -> None:
    afficher_suivi(cid)
    camp = db.campagne(cid)
    if camp and not (camp["statut"] == "en_cours" and thread_actif(cid)):
        st.rerun()  # fin de campagne : on sort du rafraîchissement automatique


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
