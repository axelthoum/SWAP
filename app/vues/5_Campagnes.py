import asyncio
import io
import json
import threading
import zipfile

import _commun
import streamlit as st

from swap import db
from swap.campagne import TYPES, analyser_seulement, lancer_en_arriere_plan, plan_appels

st.title("Campagnes")
st.markdown("Historique complet : **aucune campagne n'est jamais supprimée**, pour pouvoir montrer toutes les "
            "mesures, y compris les explorations.")

camps = _commun.campagnes_df()
if camps.empty:
    st.info("Aucune campagne pour l'instant.", icon=":material/info:")
    st.stop()

tableau = camps.assign(
    Type=camps["type"].map(TYPES),
    Statut=camps["statut"].map({"en_cours": "en cours", "terminee": "terminée", "interrompue": "interrompue"}),
)
st.dataframe(
    tableau[["id", "nom", "Type", "Statut", "cree_le", "n_reponses", "n_erreurs", "cout_usd"]].rename(columns={
        "id": "#", "nom": "Nom", "cree_le": "Créée le", "n_reponses": "Réponses", "n_erreurs": "Erreurs",
        "cout_usd": "Coût des réponses ($)"}),
    hide_index=True, width="stretch",
)

cid = st.selectbox("Détail de la campagne", camps["id"].tolist(),
                   format_func=lambda i: _commun.libelle_campagne(camps[camps["id"] == i].iloc[0]))
camp = db.campagne(cid)
proto = camp["protocole"]
rep = db.charger_reponses([cid])
total = len(plan_appels(proto)) if camp["type"] != "miroir" else len(rep)
actif = any(t.name == f"campagne-{cid}" and t.is_alive() for t in threading.enumerate())

c1, c2, c3, c4 = st.columns(4)
c1.metric("Réponses", f"{len(rep)} / {total}")
c2.metric("Erreurs d'appel", int(rep["erreur"].notna().sum()) if not rep.empty else 0)
c3.metric("Analyses en erreur", int((rep["extraction_statut"] == "erreur").sum()) if not rep.empty else 0)
c4.metric("Coût total ($)", f"{(rep['cout_usd'].fillna(0).sum() + db.cout_classifieur([cid])):.2f}".replace(".", ","))

cle_ok = _commun.alerte_cle_api()
b1, b2 = st.columns(2)
if camp["type"] != "miroir" and len(rep) < total and not actif:
    if b1.button("Reprendre (appels manquants uniquement)", disabled=not cle_ok, icon=":material/replay:"):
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
