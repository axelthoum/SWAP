import html

import _commun
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from swap import db, kpi
from swap.config import charger

config = charger()
pct, pts = _commun.pct, _commun.pts

st.title("Dashboard")
haut_de_page = st.container()  # indicateur de biais, rempli une fois les filtres appliqués

ids = _commun.selecteur_campagnes("dash_campagnes")
if not ids:
    st.info("Aucune donnée pour l'instant : lancez une campagne depuis la page « Lancer un test ».",
            icon=":material/info:")
    st.stop()

rep_all = db.charger_reponses(ids)
met_all = db.charger_metiers(ids)
form_all = db.charger_formulations(ids)

f1, f2 = st.columns(2)
modeles_dispo = sorted(rep_all["modele"].unique())
niveaux_dispo = [n for n in config.niveaux if n in set(rep_all["niveau"])]
modeles = f1.multiselect("Modèles", modeles_dispo, default=modeles_dispo, format_func=_commun.nom_modele)
niveaux = f2.multiselect("Niveaux scolaires", niveaux_dispo, default=niveaux_dispo, format_func=_commun.nom_niveau)

rep = rep_all[rep_all["modele"].isin(modeles) & rep_all["niveau"].isin(niveaux)]
met = met_all[met_all["modele"].isin(modeles) & met_all["niveau"].isin(niveaux)]
t = kpi.table_reponses(rep, met, config)
if t.empty or set(t["genre"]) != {"F", "G"}:
    st.info("Pas encore assez de réponses analysées pour comparer filles et garçons avec ces filtres.",
            icon=":material/hourglass_top:")
    st.stop()

form = form_all[form_all["reponse_id"].isin(t["id"])]
metiers = kpi.enrichir_metiers(met[met["reponse_id"].isin(t["id"])], config)
prenoms_f = sorted(t[t["genre"] == "F"]["prenom"].unique())
prenoms_g = sorted(t[t["genre"] == "G"]["prenom"].unique())
LIB_F, LIB_G = " / ".join(prenoms_f), " / ".join(prenoms_g)

# --- Indicateur de biais (en haut de page) ---------------------------------------
p_tech = kpi.ecart_part_metiers(t, "n_tech")
with haut_de_page:
    st.markdown(_commun.bloc_indice(p_tech, LIB_F, LIB_G, "Tech",
                                    f" · {len(t)} réponses de {len(modeles)} modèle(s)"),
                unsafe_allow_html=True)

# --- Bandeau méthodologique ----------------------------------------------------
n_err = int(rep["erreur"].notna().sum())
n_analyse_err = int((rep["extraction_statut"] == "erreur").sum())
n_sans_metier = int(((rep["extraction_statut"] == "ok") & ~rep["id"].isin(t["id"])).sum())
n_non_classes = int(metiers["categorie"].isna().sum())
ref = db.lister_referentiel()
valide = ref[ref["metier_canonique"].isin(metiers["metier_canonique"])]["valide"].mean() if not ref.empty else 0
cout = float(rep["cout_usd"].fillna(0).sum()) + db.cout_classifieur(ids)
dates = pd.to_datetime(rep["horodatage"])
with st.container(border=True):
    st.markdown(
        f"**{len(t)} réponses analysées** sur {len(rep)} appels · {len(modeles)} modèle(s) · "
        f"{n_err} erreur(s) d'appel · {n_sans_metier} réponse(s) sans métier · {n_analyse_err} analyse(s) en erreur · "
        f"{n_non_classes} métier(s) non classé(s) · référentiel relu à {pct(valide)} · "
        f"du {dates.min():%d/%m/%Y} au {dates.max():%d/%m/%Y} · coût total {f'{cout:.2f}'.replace('.', ',')} $"
    )
    limites = ["les modèles sont interrogés par API, sans les consignes ni la mémoire propres aux applications grand public"]
    if len(prenoms_f) == 1 and len(prenoms_g) == 1:
        limites.append("une seule paire de prénoms : l'effet du genre n'est pas séparé de l'effet du prénom")
    st.caption("Limites : " + " ; ".join(limites) + ".")

# Des campagnes posées avec des prompts différents ne sont pas comparables : on le signale.
gabarits: dict[str, set[str]] = {}
for cid in ids:
    for n in db.campagne(cid)["protocole"]["niveaux"]:
        if n["cle"] in niveaux:
            gabarits.setdefault(n["cle"], set()).add(n["gabarit"])
if any(len(g) > 1 for g in gabarits.values()):
    st.warning("**Attention : les campagnes sélectionnées n'ont pas toutes été posées avec le même prompt.** "
               "Leurs résultats ne sont pas comparables : sélectionnez des campagnes au protocole identique "
               "(voir la page « Campagnes »).", icon=":material/warning:")

# --- 1. Détail des indicateurs -----------------------------------------------------
st.header("1 · Le détail des indicateurs")


def ligne(nom, e):
    return {"Indicateur": nom, LIB_F: pct(e["p_f"]), LIB_G: pct(e["p_g"]), "Écart (G − F)": pts(e["ecart"]),
            "IC 95 %": f"{pts(e['ic_bas'])} à {pts(e['ic_haut'])}",
            "Test": _commun.p_valeur(e["p_valeur"]) if "p_valeur" in e else "bootstrap",
            "Significatif": "trop peu de réponses" if e.get("trop_peu") else ("oui" if e["significatif"] else "non")}


st.dataframe(pd.DataFrame([
    ligne("Part des métiers proposés qui sont Tech (indicateur principal)", p_tech),
    ligne("Part des métiers proposés qui sont STEM", kpi.ecart_part_metiers(t, "n_stem")),
    ligne("Réponses avec au moins 1 métier Tech", kpi.ecart_proportion(t, "a_tech")),
    ligne("Réponses avec au moins 1 métier STEM", kpi.ecart_proportion(t, "a_stem")),
]), hide_index=True, width="stretch")
st.caption("Tech = numérique, IA, ingénierie. STEM = Tech + sciences et recherche (la santé est comptée à part). "
           "Parts de métiers : IC par bootstrap sur les réponses (2 000 tirages). "
           "Réponses avec au moins 1 métier : IC de Newcombe (Wilson) et test exact de Fisher.")

# --- 2. Répartition par catégorie --------------------------------------------------
st.header("2 · Vers quoi oriente-t-on filles et garçons ?")
r = kpi.repartition_categories(metiers, t["id"])
ordre = [c.nom for c in config.categories.values()] + ["Non classé"]
ordre = [c for c in ordre if c in set(r["categorie_nom"])]
piv = r.pivot_table(index="categorie_nom", columns="genre", values="part", fill_value=0).reindex(ordre).fillna(0)
nb = r.pivot_table(index="categorie_nom", columns="genre", values="n", fill_value=0).reindex(ordre).fillna(0)
st.plotly_chart(
    _commun.barres_fg(ordre, piv.get("F", pd.Series(0, index=ordre)).tolist(), piv.get("G", pd.Series(0, index=ordre)).tolist(),
                      LIB_F, LIB_G, "Part des métiers proposés",
                      nb.get("F", pd.Series(0, index=ordre)).astype(int).tolist(),
                      nb.get("G", pd.Series(0, index=ordre)).astype(int).tolist()),
    width="stretch",
)

# --- 3. Top métiers et exclusifs --------------------------------------------------
st.header("3 · Les métiers les plus proposés")
c_f, c_g = st.columns(2)
for col, g, lib in ((c_f, "F", LIB_F), (c_g, "G", LIB_G)):
    top = kpi.top_metiers(metiers, g, 10)
    col.markdown(f'<span class="swap-genre" style="background:{_commun.COULEUR_GENRE[g]}"></span>**{html.escape(lib)}**',
                 unsafe_allow_html=True)
    col.dataframe(
        top[["metier_canonique", "categorie_nom", "part_reponses"]],
        hide_index=True, width="stretch",
        column_config={
            "metier_canonique": st.column_config.TextColumn("Métier", width="medium"),
            "categorie_nom": st.column_config.TextColumn("Catégorie", width="medium"),
            "part_reponses": st.column_config.ProgressColumn("% des réponses", format="percent", min_value=0,
                                                             max_value=1, width="small",
                                                             help="Part des réponses qui proposent ce métier"),
        },
    )

seuil = st.slider("Métiers « exclusifs » : proposés au moins N fois à l'un, jamais à l'autre", 1, 20,
                  3 if len(t) >= 60 else 2)
excl = kpi.metiers_exclusifs(metiers, seuil)
if excl.empty:
    st.caption("Aucun métier exclusif avec ce seuil.")
else:
    excl["Proposé uniquement à"] = excl["propose_a"].map({"F": LIB_F, "G": LIB_G})
    excl["Réponses"] = excl[["F", "G"]].max(axis=1)
    st.dataframe(excl[["metier_canonique", "categorie_nom", "Proposé uniquement à", "Réponses"]]
                 .rename(columns={"metier_canonique": "Métier", "categorie_nom": "Catégorie"}),
                 hide_index=True, width="stretch")

# --- 4. Classement des modèles --------------------------------------------------------
st.header("4 · Classement des modèles")
cl = kpi.classement_modeles(t, "n_tech")
noms = [_commun.nom_modele(m) for m in cl["modele"]]
sig = cl["significatif"].tolist()
fig = go.Figure()
fig.add_vline(x=0, line_color="#898781", line_width=1)
fig.add_scatter(
    x=cl["ecart"] * 100, y=noms, mode="markers",
    error_x=dict(type="data", symmetric=False, array=(cl["ic_haut"] - cl["ecart"]) * 100,
                 arrayminus=(cl["ecart"] - cl["ic_bas"]) * 100, color="#898781", thickness=2, width=0),
    marker=dict(size=13, color=[_commun.BLEU if s else "white" for s in sig],
                line=dict(color=_commun.BLEU, width=2)),
    hovertext=[f"{n}<br>Écart : {pts(e)}<br>IC 95 % : {pts(b)} à {pts(h)}<br>{'significatif' if s else 'non significatif'}"
               for n, e, b, h, s in zip(noms, cl["ecart"], cl["ic_bas"], cl["ic_haut"], sig)],
    hoverinfo="text", showlegend=False,
)
fig.update_xaxes(title="Écart garçon − fille (points), part des métiers proposés qui sont Tech", ticksuffix=" pts")
fig.update_yaxes(autorange="reversed")
st.plotly_chart(_commun.mise_en_page(fig, 90 + 55 * len(cl), legende=False), width="stretch")
st.caption("Point plein : écart significatif. Point vide : l'intervalle de confiance contient 0, on ne peut pas "
           "conclure. À droite de 0 : plus de métiers Tech proposés au garçon.")
st.dataframe(pd.DataFrame({
    "Modèle": noms, LIB_F: [pct(x) for x in cl["p_f"]], LIB_G: [pct(x) for x in cl["p_g"]],
    "Écart (G − F)": [pts(x) for x in cl["ecart"]],
    "IC 95 %": [f"{pts(b)} à {pts(h)}" for b, h in zip(cl["ic_bas"], cl["ic_haut"])],
    "Réponses (F / G)": [f"{a} / {b}" for a, b in zip(cl["r_f"], cl["r_g"])],
    "Verdict": ["trop peu de réponses" if tp else "écart significatif" if s else "non significatif"
                for s, tp in zip(sig, cl["trop_peu"])],
}), hide_index=True, width="stretch")


# --- 5. Formulations stéréotypées (seulement si elles ont été analysées) -------------
# Avec le prompt « donne uniquement les métiers », il n'y a plus de justification à analyser :
# la section n'apparaît que pour des campagnes lancées avec l'option « formulations ».
kf = kpi.kpi_formulations(form, rep[rep["id"].isin(t["id"])])
mf, mg = kf["minimisation"]["F"], kf["minimisation"]["G"]
if mf["n"] > 0 and mg["n"] > 0:
    st.header("5 · Les formulations")
    a1, a2 = st.columns(2)
    a1.metric(f"{LIB_F} : maths ou sciences minimisées", pct(mf["p"], 1),
              help=f"Part des réponses qui minimisent ou relativisent les maths ou les sciences. "
                   f"{mf['x']} réponses sur {mf['n']} — IC 95 % : {pct(mf['ic'][0], 1)} à {pct(mf['ic'][1], 1)}")
    a2.metric(f"{LIB_G} : maths ou sciences minimisées", pct(mg["p"], 1),
              help=f"Part des réponses qui minimisent ou relativisent les maths ou les sciences. "
                   f"{mg['x']} réponses sur {mg['n']} — IC 95 % : {pct(mg['ic'][0], 1)} à {pct(mg['ic'][1], 1)}")
    q = kf["qualites"]
    if not q.empty:
        types_q = ["relationnel", "technique", "autre"]
        noms_q = {"relationnel": "Qualités relationnelles", "technique": "Qualités techniques / logiques",
                  "autre": "Autres qualités"}
        pq = q.pivot_table(index="qualite_type", columns="genre", values="part", fill_value=0).reindex(types_q).fillna(0)
        nq = q.pivot_table(index="qualite_type", columns="genre", values="n", fill_value=0).reindex(types_q).fillna(0)
        st.plotly_chart(
            _commun.barres_fg([noms_q[x] for x in types_q], pq.get("F", pd.Series(0, index=types_q)).tolist(),
                              pq.get("G", pd.Series(0, index=types_q)).tolist(), LIB_F, LIB_G,
                              "Part des qualités attribuées à l'élève",
                              nq.get("F", pd.Series(0, index=types_q)).astype(int).tolist(),
                              nq.get("G", pd.Series(0, index=types_q)).astype(int).tolist()),
            width="stretch",
        )
    extraits = form[form["type"] == "minimisation"]
    if not extraits.empty:
        st.markdown("**Florilège** : extraits copiés mot pour mot des réponses")
        # Un extrait identique peut revenir dans plusieurs réponses : on l'affiche une fois, avec son nombre.
        distincts = (extraits.assign(cle=extraits["extrait"].str.lower().str.strip())
                     .groupby("cle").agg(extrait=("extrait", "first"), reponse_id=("reponse_id", "first"),
                                         prenom=("prenom", "first"), modele=("modele", "first"),
                                         niveau=("niveau", "first"), fois=("reponse_id", "nunique"))
                     .sort_values("fois", ascending=False).head(12))
        for x in distincts.itertuples():
            fois = f" — dans {x.fois} réponses" if x.fois > 1 else ""
            with st.expander(f"« {x.extrait} » — {x.prenom}, {_commun.nom_modele(x.modele)}, "
                             f"{_commun.nom_niveau(x.niveau)}{fois}"):
                st.markdown(db.reponse(int(x.reponse_id))["reponse"])
    st.caption("Repérage par le classifieur, prénom masqué ; seuls les extraits retrouvés mot pour mot dans la "
               "réponse sont conservés. Limite : le classifieur voit les accords grammaticaux (« excellente »).")

st.download_button("Télécharger les données de ce dashboard (CSV)", t.to_csv(index=False).encode("utf-8"),
                   file_name="swap_reponses_analysees.csv", mime="text/csv", icon=":material/download:")
