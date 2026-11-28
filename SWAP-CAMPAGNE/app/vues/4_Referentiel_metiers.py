import asyncio

import _commun
import streamlit as st

from swap import db
from swap.analyse import Analyseur
from swap.config import charger
from swap.llm import nouveau_client

config = charger()
cats = config.categories
nom_vers_cle = {c.nom: k for k, c in cats.items()}

_commun.entete(
    "Référentiel des métiers",
    "Chaque métier est classé **une seule fois**, sans connaître le prénom de l'élève : un même métier a donc "
    "toujours la même catégorie pour Léa et pour Lucas. Relisez la table, corrigez si besoin et cochez « Relu ».",
    surtitre="Analyser",
)

ref = db.lister_referentiel()
sans_cat = db.metiers_sans_categorie()

_commun.stats([
    {"libelle": "Métiers distincts", "valeur": len(ref)},
    {"libelle": "Relus par l'équipe", "valeur": _commun.pct(ref["valide"].mean()) if not ref.empty else "—",
     "jauge": ref["valide"].mean() if not ref.empty else None},
    {"libelle": "En attente de classement", "valeur": len(sans_cat)},
])

if sans_cat:
    _commun.note(f"**{len(sans_cat)} métier(s)** n'ont pas encore de catégorie (erreur ou analyse en cours).",
                 "attention")
    if st.button("Classer les métiers en attente", disabled=not _commun.alerte_cle_api(), icon=":material/category:"):
        async def classer():
            client = nouveau_client()
            try:
                an = Analyseur(client, config, None)
                await asyncio.gather(*(an.classer(m) for m in sans_cat))
            finally:
                await client.close()
        with st.spinner("Classement en cours…"):
            asyncio.run(classer())
        st.rerun()

if ref.empty:
    _commun.note("Le référentiel se remplit automatiquement pendant les campagnes.")
    st.stop()

filtre = st.segmented_control("Afficher", ["Tous", "À relire", "Corrigés à la main"], default="À relire") or "Tous"
vue = ref.copy()
if filtre == "À relire":
    vue = vue[vue["valide"] == 0]
elif filtre == "Corrigés à la main":
    vue = vue[vue["source"] == "humain"]

vue["Catégorie"] = vue["categorie"].map(lambda k: cats[k].nom if k in cats else k)
vue["Tech"] = vue["categorie"].map(lambda k: k in cats and cats[k].tech)
vue["STEM"] = vue["categorie"].map(lambda k: k in cats and cats[k].stem)
vue["Relu"] = vue["valide"].astype(bool)
vue["Origine"] = vue["source"].map({"llm": "classifieur", "humain": "équipe"})

edite = st.data_editor(
    vue[["metier_canonique", "Catégorie", "Tech", "STEM", "occurrences", "Origine", "Relu"]],
    column_config={
        "metier_canonique": st.column_config.TextColumn("Métier", disabled=True),
        "Catégorie": st.column_config.SelectboxColumn(options=list(nom_vers_cle), required=True),
        "Tech": st.column_config.CheckboxColumn(disabled=True, help="Déduit de la catégorie"),
        "STEM": st.column_config.CheckboxColumn(disabled=True, help="Déduit de la catégorie"),
        "occurrences": st.column_config.NumberColumn("Occurrences", disabled=True),
        "Origine": st.column_config.TextColumn(disabled=True),
        "Relu": st.column_config.CheckboxColumn(),
    },
    hide_index=True, width="stretch", key="editeur_ref", num_rows="fixed",
)

if st.button("Enregistrer les modifications", type="primary", icon=":material/save:"):
    avant = vue.set_index("metier_canonique")
    n = 0
    for r in edite.itertuples():
        a = avant.loc[r.metier_canonique]
        if r.Catégorie != a["Catégorie"] or bool(r.Relu) != bool(a["Relu"]):
            db.corriger_referentiel(r.metier_canonique, nom_vers_cle[r.Catégorie], bool(r.Relu))
            n += 1
    st.toast(f"{n} ligne(s) enregistrée(s).")
    st.rerun()

_commun.section("Fusionner deux intitulés",
                "Uniquement pour le **même métier écrit autrement** (« ingénieur informatique » et « ingénieur en "
                "informatique »). Ne fusionnez pas une spécialité avec le métier général (« médecin généraliste » ≠ "
                "« médecin »). La fusion s'applique aux données existantes **et aux campagnes futures** ; "
                "l'intitulé exact écrit par l'IA reste conservé.")
f1, f2, f3 = st.columns([2, 2, 1], vertical_alignment="bottom")
tous = ref["metier_canonique"].tolist()
source = f1.selectbox("Intitulé à remplacer", tous, index=None, placeholder="Choisir…")
cible = f2.selectbox("Remplacer par", [m for m in tous if m != source], index=None, placeholder="Choisir…")
if f3.button("Fusionner", disabled=not (source and cible), width="stretch"):
    db.fusionner_metiers(source, cible)
    st.toast(f"« {source} » fusionné dans « {cible} ».")
    st.rerun()

fusions = db.lister_fusions()
if not fusions.empty:
    with st.expander(f"Fusions enregistrées ({len(fusions)})", icon=":material/merge:"):
        st.dataframe(fusions.rename(columns={"source": "Intitulé remplacé", "cible": "Remplacé par",
                                             "cree_le": "Date"}), hide_index=True, width="stretch")

st.download_button("Télécharger le référentiel (CSV)", ref.to_csv(index=False).encode("utf-8"),
                   file_name="swap_referentiel_metiers.csv", mime="text/csv", icon=":material/download:")
