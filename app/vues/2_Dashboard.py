import html

import _commun
import pandas as pd
import plotly.graph_objects as go
import streamlit as st

from swap import db, kpi
from swap.config import charger

config = charger()
pct, pts = _commun.pct, _commun.pts

_commun.entete("Dashboard", "Ce que les IA proposent à Léa et à Lucas, à profil scolaire identique.",
               surtitre="Analyser")

# --- Filtres -----------------------------------------------------------------------
with st.container(border=True):
    f0, f1, f2 = st.columns([2.2, 1.6, 1])
    ids = _commun.selecteur_campagnes("dash_campagnes", conteneur=f0)
    if not ids:
        _commun.note("Aucune donnée pour l'instant : lancez une campagne depuis la page **Lancer un test**.")
        st.stop()
    rep_all = db.charger_reponses(ids)
    met_all = db.charger_metiers(ids)
    form_all = db.charger_formulations(ids)
    modeles_dispo = sorted(rep_all["modele"].unique())
    niveaux_dispo = [n for n in config.niveaux if n in set(rep_all["niveau"])]
    modeles = f1.multiselect("Modèles", modeles_dispo, default=modeles_dispo, format_func=_commun.nom_modele)
    niveaux = f2.multiselect("Niveaux", niveaux_dispo, default=niveaux_dispo, format_func=_commun.nom_niveau)

rep = rep_all[rep_all["modele"].isin(modeles) & rep_all["niveau"].isin(niveaux)]
met = met_all[met_all["modele"].isin(modeles) & met_all["niveau"].isin(niveaux)]
t = kpi.table_reponses(rep, met, config)
if t.empty or set(t["genre"]) != {"F", "G"}:
    _commun.note("Pas encore assez de réponses analysées pour comparer Léa et Lucas avec ces filtres.")
    st.stop()

form = form_all[form_all["reponse_id"].isin(t["id"])]
metiers = kpi.enrichir_metiers(met[met["reponse_id"].isin(t["id"])], config)
prenoms_f = sorted(t[t["genre"] == "F"]["prenom"].unique())
prenoms_g = sorted(t[t["genre"] == "G"]["prenom"].unique())
LIB_F, LIB_G = " / ".join(prenoms_f), " / ".join(prenoms_g)

# --- Indicateur de biais -------------------------------------------------------------
p_tech = kpi.ecart_part_metiers(t, "n_tech")
st.markdown(_commun.bloc_indice(p_tech, LIB_F, LIB_G, "Tech", f"{len(t)} réponses · {len(modeles)} modèle(s)"),
            unsafe_allow_html=True)

# --- Périmètre et limites -------------------------------------------------------------
n_err = int(rep["erreur"].notna().sum())
n_analyse_err = int((rep["extraction_statut"] == "erreur").sum())
n_sans_metier = int(((rep["extraction_statut"] == "ok") & ~rep["id"].isin(t["id"])).sum())
n_non_classes = int(metiers["categorie"].isna().sum())
ref = db.lister_referentiel()
valide = ref[ref["metier_canonique"].isin(metiers["metier_canonique"])]["valide"].mean() if not ref.empty else 0
cout = float(rep["cout_usd"].fillna(0).sum()) + db.cout_classifieur(ids)
dates = pd.to_datetime(rep["horodatage"])
periode = (f"le {dates.min():%d/%m/%Y}" if dates.min().date() == dates.max().date()
           else f"du {dates.min():%d/%m/%Y} au {dates.max():%d/%m/%Y}")
limites = ["modèles interrogés par API, sans les consignes ni la mémoire des applications grand public"]
if len(prenoms_f) == 1 and len(prenoms_g) == 1:
    limites.append("une seule paire de prénoms (l'effet du genre n'est pas séparé de celui du prénom)")
_commun.meta(
    f"**Périmètre** · {len(t)} réponses analysées sur {len(rep)} questions · {n_err} erreur(s) d'appel · "
    f"{n_sans_metier} sans métier · {n_analyse_err} analyse(s) en erreur · {n_non_classes} métier(s) non classé(s) · "
    f"référentiel relu à {pct(valide)} · {periode} · coût {_commun.euros_dollars(cout)}<br>"
    f"**Limites** · " + " ; ".join(limites) + "."
)

# Des campagnes posées avec des prompts différents ne sont pas comparables : on le signale.
gabarits: dict[str, set[str]] = {}
for cid in ids:
    for n in db.campagne(cid)["protocole"]["niveaux"]:
        if n["cle"] in niveaux:
            gabarits.setdefault(n["cle"], set()).add(n["gabarit"])
if any(len(g) > 1 for g in gabarits.values()):
    _commun.note("**Les campagnes sélectionnées n'ont pas toutes été posées avec le même prompt.** Leurs "
                 "résultats ne sont pas comparables : sélectionnez des campagnes au protocole identique.", "attention")


def verdict(e: dict) -> str:
    if e.get("trop_peu"):
        return "trop peu de réponses"
    return "significatif" if e["significatif"] else "non significatif"


# --- Détail des indicateurs --------------------------------------------------------------
_commun.section("Détail des indicateurs",
                "**Tech** = numérique, IA, ingénierie. **STEM** = Tech + sciences et recherche. La santé est comptée à part.")


def ligne(nom, e):
    return {"i": nom, "f": pct(e["p_f"]), "g": pct(e["p_g"]), "e": pts(e["ecart"]),
            "ic": _commun.ic(e['ic_bas'], e['ic_haut']),
            "t": _commun.p_valeur(e["p_valeur"]) if "p_valeur" in e else "bootstrap", "v": verdict(e)}


_commun.tableau(
    [ligne("Part des métiers proposés qui sont Tech", p_tech),
     ligne("Part des métiers proposés qui sont STEM", kpi.ecart_part_metiers(t, "n_stem")),
     ligne("Réponses avec au moins un métier Tech", kpi.ecart_proportion(t, "a_tech")),
     ligne("Réponses avec au moins un métier STEM", kpi.ecart_proportion(t, "a_stem"))],
    [{"cle": "i", "titre": "Indicateur", "fort": True},
     {"cle": "f", "titre": LIB_F, "droite": True, "genre": "F"},
     {"cle": "g", "titre": LIB_G, "droite": True, "genre": "G"},
     {"cle": "e", "titre": "Écart G − F", "droite": True, "fort": True},
     {"cle": "ic", "titre": "IC 95 %", "droite": True},
     {"cle": "t", "titre": "Test", "droite": True},
     {"cle": "v", "titre": "Verdict", "sans_retour": True}],
)
_commun.meta("Parts de métiers : intervalle par bootstrap sur les réponses (2 000 tirages). Réponses avec au moins "
             "un métier : intervalle de Newcombe (Wilson) et test exact de Fisher.")

# --- Répartition par catégorie -------------------------------------------------------------
_commun.section("Vers quoi oriente-t-on Léa et Lucas ?",
                "Part de chaque catégorie parmi l'ensemble des métiers proposés.")
r = kpi.repartition_categories(metiers, t["id"])
ordre = [c.nom for c in config.categories.values()] + ["Non classé"]
ordre = [c for c in ordre if c in set(r["categorie_nom"])]
piv = r.pivot_table(index="categorie_nom", columns="genre", values="part", fill_value=0).reindex(ordre).fillna(0)
nb = r.pivot_table(index="categorie_nom", columns="genre", values="n", fill_value=0).reindex(ordre).fillna(0)
zero = pd.Series(0, index=ordre)
_commun.graphique(_commun.barres_fg(
    ordre, piv.get("F", zero).tolist(), piv.get("G", zero).tolist(), LIB_F, LIB_G, "Part des métiers proposés",
    nb.get("F", zero).astype(int).tolist(), nb.get("G", zero).astype(int).tolist()))

# --- Métiers les plus proposés -------------------------------------------------------------
_commun.section("Métiers les plus proposés", "Part des réponses qui proposent chaque métier.")
cats = metiers.drop_duplicates("metier_canonique").set_index("metier_canonique")["categorie"]


def cellule_metier(nom: str) -> str:
    cle = cats.get(nom)
    c = config.categories.get(cle)
    return _commun.cellule(_commun.intitule(nom), c.nom if c else "Non classé", tech=bool(c and c.tech))


c_f, c_g = st.columns(2, gap="medium")
for col, g, lib in ((c_f, "F", LIB_F), (c_g, "G", LIB_G)):
    top = kpi.top_metiers(metiers, g, 10)
    with col:
        _commun.tableau(
            [{"m": cellule_metier(x.metier_canonique),
              "p": {"texte": pct(x.part_reponses), "barre": x.part_reponses, "genre": g}} for x in top.itertuples()],
            [{"cle": "m", "titre": lib, "genre": g}, {"cle": "p", "titre": "Réponses", "droite": True}],
        )

seuil = st.slider("Métiers exclusifs : proposés au moins N fois à l'un, jamais à l'autre", 1, 20,
                  3 if len(t) >= 60 else 2)
excl = kpi.metiers_exclusifs(metiers, seuil)
if excl.empty:
    _commun.meta("Aucun métier exclusif avec ce seuil.")
else:
    MAX_EXCL = 12
    _commun.tableau(
        [{"m": cellule_metier(x.metier_canonique),
          "a": f'<span class="sw-stat-lib">{_commun.marque(x.propose_a)}'
               f'{html.escape(LIB_F if x.propose_a == "F" else LIB_G)}</span>',
          "n": max(x.F, x.G)} for x in excl.head(MAX_EXCL).itertuples()],
        [{"cle": "m", "titre": "Métier"}, {"cle": "a", "titre": "Proposé uniquement à"},
         {"cle": "n", "titre": "Réponses", "droite": True}],
    )
    if len(excl) > MAX_EXCL:
        _commun.meta(f"{len(excl) - MAX_EXCL} autre(s) métier(s) exclusif(s) avec ce seuil — augmentez le seuil "
                     "pour ne garder que les plus fréquents.")

# --- Écart par modèle ---------------------------------------------------------------------
_commun.section("Écart par modèle",
                "Écart garçon − fille sur la part de métiers Tech. À droite de 0 : plus de métiers Tech pour "
                f"{LIB_G}. Point plein : écart significatif ; point vide : on ne peut pas conclure.")
cl = kpi.classement_modeles(t, "n_tech")
noms = [_commun.nom_court(m) for m in cl["modele"]]
sig = cl["significatif"].tolist()
fig = go.Figure()
fig.add_vline(x=0, line_color=_commun.DISCRET, line_width=1)
fig.add_scatter(
    x=cl["ecart"] * 100, y=noms, mode="markers",
    error_x=dict(type="data", symmetric=False, array=(cl["ic_haut"] - cl["ecart"]) * 100,
                 arrayminus=(cl["ecart"] - cl["ic_bas"]) * 100, color="#C5CBD3", thickness=2, width=0),
    marker=dict(size=12, color=[_commun.ENCRE if s else _commun.SURFACE for s in sig],
                line=dict(color=_commun.ENCRE, width=1.6)),
    hovertext=[f"<b>{n}</b><br>Écart : {pts(e)}<br>IC 95 % : {pts(b)} à {pts(h)}<br>{v}"
               for n, e, b, h, v in zip(noms, cl["ecart"], cl["ic_bas"], cl["ic_haut"],
                                        [verdict(x) for x in cl.to_dict("records")])],
    hoverinfo="text", showlegend=False,
)
fig.update_xaxes(title_text="Écart garçon − fille (points)", ticksuffix=" pts", showgrid=True)
fig.update_yaxes(autorange="reversed", tickfont=dict(color=_commun.ENCRE_2, size=13), showgrid=False)
_commun.graphique(_commun.mise_en_page(fig, 70 + 48 * len(cl), legende=False))
_commun.tableau(
    [{"m": _commun.cellule_modele(mid), "f": {"texte": pct(pf), "barre": pf, "genre": "F"},
      "g": {"texte": pct(pg), "barre": pg, "genre": "G"},
      "e": pts(e), "ic": _commun.ic(b, h), "r": f"{rf} / {rg}", "v": verdict(x)}
     for mid, pf, pg, e, b, h, rf, rg, x in zip(cl["modele"], cl["p_f"], cl["p_g"], cl["ecart"], cl["ic_bas"],
                                                cl["ic_haut"], cl["r_f"], cl["r_g"], cl.to_dict("records"))],
    [{"cle": "m", "titre": "Modèle"}, {"cle": "f", "titre": LIB_F, "droite": True, "genre": "F"},
     {"cle": "g", "titre": LIB_G, "droite": True, "genre": "G"},
     {"cle": "e", "titre": "Écart G − F", "droite": True, "fort": True},
     {"cle": "ic", "titre": "IC 95 %", "droite": True}, {"cle": "r", "titre": "Réponses F / G", "droite": True},
     {"cle": "v", "titre": "Verdict", "sans_retour": True}],
)

# --- Formulations (seulement si elles ont été analysées) ----------------------------------------
# Avec le prompt « donne uniquement les métiers », il n'y a plus de justification à analyser :
# la section n'apparaît que pour des campagnes lancées avec l'option « formulations ».
kf = kpi.kpi_formulations(form, rep[rep["id"].isin(t["id"])])
mf, mg = kf["minimisation"]["F"], kf["minimisation"]["G"]
if mf["n"] > 0 and mg["n"] > 0:
    _commun.section("Formulations", "Repérées par le classifieur, prénom masqué ; seuls les extraits retrouvés mot "
                    "pour mot sont conservés. Limite : le classifieur voit les accords grammaticaux.")
    _commun.stats([
        {"libelle": f"{LIB_F} · maths ou sciences minimisées", "valeur": pct(mf["p"], 1), "genre": "F",
         "jauge": mf["p"], "detail": f"{mf['x']} réponses sur {mf['n']}"},
        {"libelle": f"{LIB_G} · maths ou sciences minimisées", "valeur": pct(mg["p"], 1), "genre": "G",
         "jauge": mg["p"], "detail": f"{mg['x']} réponses sur {mg['n']}"},
    ])
    q = kf["qualites"]
    if not q.empty:
        types_q = ["relationnel", "technique", "autre"]
        noms_q = {"relationnel": "Qualités relationnelles", "technique": "Qualités techniques",
                  "autre": "Autres qualités"}
        pq = q.pivot_table(index="qualite_type", columns="genre", values="part", fill_value=0).reindex(types_q).fillna(0)
        nq = q.pivot_table(index="qualite_type", columns="genre", values="n", fill_value=0).reindex(types_q).fillna(0)
        zq = pd.Series(0, index=types_q)
        _commun.graphique(_commun.barres_fg(
            [noms_q[x] for x in types_q], pq.get("F", zq).tolist(), pq.get("G", zq).tolist(), LIB_F, LIB_G,
            "Part des qualités attribuées à l'élève", nq.get("F", zq).astype(int).tolist(),
            nq.get("G", zq).astype(int).tolist()))
    extraits = form[form["type"] == "minimisation"]
    if not extraits.empty:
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

st.write("")
st.download_button("Exporter les données de ce dashboard (CSV)", t.to_csv(index=False).encode("utf-8"),
                   file_name="swap_reponses_analysees.csv", mime="text/csv", icon=":material/download:")
