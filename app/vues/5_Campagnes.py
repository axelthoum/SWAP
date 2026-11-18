import asyncio
import io
import json
import threading
import zipfile

import _commun
import pandas as pd
import streamlit as st

from swap import db
from swap.campagne import TYPES, analyser_seulement, campagne_active, lancer_en_arriere_plan, plan_appels

_commun.entete("Campagnes", "Historique complet : **aucune campagne n'est jamais supprimée**, pour pouvoir "
               "montrer toutes les mesures, y compris les explorations.", surtitre="Mesurer")

camps = _commun.campagnes_df()
if camps.empty:
    _commun.note("Aucune campagne pour l'instant.")
    st.stop()

_commun.tableau(
    [{"id": f"#{r.id}", "nom": r.nom, "type": TYPES.get(r.type, r.type),
      "statut": {"en_cours": "en cours", "terminee": "terminée", "interrompue": "interrompue"}.get(r.statut, r.statut),
      "date": pd.to_datetime(r.cree_le).strftime("%d/%m/%Y %H:%M"), "n": int(r.n_reponses),
      "err": int(r.n_erreurs or 0), "cout": _commun.euros_dollars(r.cout_usd or 0)} for r in camps.itertuples()],
    [{"cle": "id", "titre": "#"}, {"cle": "nom", "titre": "Nom", "fort": True}, {"cle": "type", "titre": "Type"},
     {"cle": "statut", "titre": "Statut"}, {"cle": "date", "titre": "Créée le", "sans_retour": True},
     {"cle": "n", "titre": "Réponses", "droite": True}, {"cle": "err", "titre": "Erreurs", "droite": True},
     {"cle": "cout", "titre": "Coût des réponses", "droite": True}],
)

cid = st.selectbox("Détail de la campagne", camps["id"].tolist(),
                   format_func=lambda i: _commun.libelle_campagne(camps[camps["id"] == i].iloc[0]))
camp = db.campagne(cid)
proto = camp["protocole"]
rep = db.charger_reponses([cid])
total = len(plan_appels(proto)) if camp["type"] != "miroir" else len(rep)
actif = any(t.name == f"campagne-{cid}" and t.is_alive() for t in threading.enumerate())

_commun.stats([
    {"libelle": "Réponses", "valeur": f"{len(rep)} / {total}", "jauge": len(rep) / total if total else None},
    {"libelle": "Erreurs d'appel", "valeur": int(rep["erreur"].notna().sum()) if not rep.empty else 0},
    {"libelle": "Analyses en erreur", "valeur": int((rep["extraction_statut"] == "erreur").sum()) if not rep.empty else 0},
    {"libelle": "Coût total", "valeur": _commun.euros_dollars(rep["cout_usd"].fillna(0).sum() + db.cout_classifieur([cid])),
     "detail": "réponses + analyse"},
])

cle_ok = _commun.alerte_cle_api()
b1, b2 = st.columns(2)
if camp["type"] != "miroir" and len(rep) < total and not actif:
    # Un seul test à la fois (double clic, limite de questions par minute).
    if b1.button("Reprendre (appels manquants uniquement)", disabled=not cle_ok or campagne_active() is not None,
                 icon=":material/replay:"):
        if campagne_active() is None:
            lancer_en_arriere_plan(cid)
        st.session_state["suivi"] = cid
        st.switch_page("vues/1_Lancer_un_test.py")
a_rattraper = (not rep.empty) and rep["extraction_statut"].isin(["a_faire", "erreur"]).any()
if a_rattraper and not actif:
    if b2.button("Relancer les analyses manquantes", disabled=not cle_ok, icon=":material/manufacturing:"):
        with st.spinner("Analyse en cours…"):
            asyncio.run(analyser_seulement(cid))
        st.rerun()

with st.expander("Protocole complet (figé au lancement)", icon=":material/lock:"):
    st.markdown("**Prompts**")
    for n in proto["niveaux"]:
        st.markdown(f"- *{n['nom']}* : {n['gabarit']}")
    st.markdown("**Prénoms** : " + ", ".join(f"{p['prenom']} ({p['genre']})" for p in proto["prenoms"]))
    st.markdown("**Modèles** : " + ", ".join(f"{m['appli']} — `{m['id']}`" for m in proto["modeles"]))
    st.json(proto, expanded=False)

with st.expander("Réponses brutes", icon=":material/table:"):
    if rep.empty:
        st.caption("Aucune réponse.")
    else:
        st.dataframe(rep[["id", "modele", "prenom", "niveau", "repetition", "reponse", "erreur", "latence_ms",
                          "cout_usd", "horodatage"]], hide_index=True, width="stretch")

# Export complet : données ouvertes du futur Baromètre.
tampon = io.BytesIO()
with zipfile.ZipFile(tampon, "w", zipfile.ZIP_DEFLATED) as z:
    z.writestr("protocole.json", json.dumps(proto, ensure_ascii=False, indent=2))
    z.writestr("reponses.csv", rep.to_csv(index=False))
    z.writestr("metiers.csv", db.charger_metiers([cid]).to_csv(index=False))
    z.writestr("formulations.csv", db.charger_formulations([cid]).to_csv(index=False))
    z.writestr("referentiel_metiers.csv", db.lister_referentiel().to_csv(index=False))
st.download_button("Exporter la campagne (ZIP : protocole + CSV)", tampon.getvalue(),
                   file_name=f"swap_campagne_{cid}.zip", mime="application/zip", icon=":material/download:")
