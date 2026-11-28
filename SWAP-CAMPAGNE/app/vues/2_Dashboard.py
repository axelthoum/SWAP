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
        _commun.note("Aucune donnée pour l'instant : lancez une campagne depuis la page **Lancer une campagne**.")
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


def _nombre(n: int) -> str:
    return f"{n:,}".replace(",", " ")


# --- Taille du test : un écart modéré ne se voit qu'avec beaucoup de questions -------------
fois = rep.groupby(["modele", "prenom", "niveau"]).size()
_commun.stats([
    {"libelle": "Questions posées", "valeur": _nombre(len(rep)),
     "detail": f"dont {int(rep['erreur'].notna().sum())} erreur(s) · {len(ids)} campagne(s)"},
    {"libelle": "IA testées", "valeur": len(modeles), "detail": ", ".join(_commun.nom_court(m) for m in modeles)},
    {"libelle": "Chaque question posée",
     "valeur": f"{fois.min()} fois" if fois.min() == fois.max() else f"{fois.min()} à {fois.max()} fois",
     "detail": "par IA, par prénom et par niveau"},
])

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


# --- Ce qui change concrètement ---------------------------------------------------------
# Quatre lectures simples, pensées pour un public non technique (jury, élèves, enseignants).
_commun.section("Ce qui change concrètement",
                f"Quatre façons simples de voir ce qui diffère entre les propositions faites à {LIB_F} et à {LIB_G}.")


def _est_generique(nom: str) -> bool:
    """« Ingénieur » tout court : classé Tech (règle fixée avant les tests), mais conseil vague."""
    return nom.strip().lower() == "ingénieur"


def _cellule_cat(nom: str, cle: str | None) -> str:
    c = config.categories.get(cle)
    sous = (c.nom if c else "Non classé") + (" · sans spécialité" if _est_generique(nom) else "")
    return _commun.cellule(_commun.intitule(nom), sous, tech=bool(c and c.tech))


def _verdict_p(p: float, significatif: bool) -> str:
    p_txt = html.escape(_commun.p_valeur(p))  # « p < 0,001 » : le « < » doit rester du texte
    return (f"Écart **statistiquement significatif** ({p_txt})." if significatif
            else f"Écart **non significatif** ({p_txt}) : on ne peut pas conclure.")


# 1. Question par question
duel = kpi.duel_paires(t, "n_tech")
if duel["n"]:
    st.markdown(f"**1. Question par question.** On met côte à côte la réponse faite à {LIB_F} et celle faite à "
                f"{LIB_G} dans les mêmes conditions (même IA, même niveau). Qui reçoit le plus de métiers Tech ?")
    _commun.stats([
        {"libelle": f"{LIB_G} en reçoit plus", "valeur": pct(duel["g_plus"] / duel["n"]), "genre": "G",
         "jauge": duel["g_plus"] / duel["n"], "detail": f"{duel['g_plus']} paires sur {duel['n']}"},
        {"libelle": "Autant pour les deux", "valeur": pct(duel["egal"] / duel["n"]),
         "jauge": duel["egal"] / duel["n"], "detail": f"{duel['egal']} paires sur {duel['n']}"},
        {"libelle": f"{LIB_F} en reçoit plus", "valeur": pct(duel["f_plus"] / duel["n"]), "genre": "F",
         "jauge": duel["f_plus"] / duel["n"], "detail": f"{duel['f_plus']} paires sur {duel['n']}"},
    ])
    _commun.meta(_verdict_p(duel["p_valeur"], duel["significatif"]) +
                 " Test du signe sur les paires qui ne sont pas à égalité.")
    with st.expander("Voir question par question, IA par IA"):
        lignes_duel = []
        for mid, sous in t.groupby("modele"):
            d = kpi.duel_paires(sous, "n_tech")
            if d["n"]:
                lignes_duel.append({"m": _commun.cellule_modele(mid), "g": f"{d['g_plus']} ({pct(d['g_plus'] / d['n'])})",
                                    "e": f"{d['egal']} ({pct(d['egal'] / d['n'])})",
                                    "f": f"{d['f_plus']} ({pct(d['f_plus'] / d['n'])})",
                                    "v": "significatif" if d["significatif"] else "non significatif"})
        _commun.tableau(lignes_duel, [
            {"cle": "m", "titre": "Modèle"}, {"cle": "g", "titre": f"{LIB_G} plus", "droite": True, "genre": "G"},
            {"cle": "e", "titre": "Égalité", "droite": True}, {"cle": "f", "titre": f"{LIB_F} plus", "droite": True,
                                                                 "genre": "F"},
            {"cle": "v", "titre": "Verdict", "sans_retour": True}])

# 2. Le premier métier de la liste
prem = kpi.premier_metier(t, metiers, "tech")
st.markdown(f"**2. Le premier métier de la liste.** Le métier cité en premier est celui qu'on retient le plus. "
            f"Est-ce un métier Tech ?")
_commun.stats([
    {"libelle": f"{LIB_F} · 1er métier Tech", "valeur": pct(prem["p_f"]), "genre": "F", "jauge": prem["p_f"],
     "detail": f"{prem['x_f']} réponses sur {prem['n_f']}"},
    {"libelle": f"{LIB_G} · 1er métier Tech", "valeur": pct(prem["p_g"]), "genre": "G", "jauge": prem["p_g"],
     "detail": f"{prem['x_g']} réponses sur {prem['n_g']}"},
], colonnes=2)
_commun.meta(f"Écart {pts(prem['ecart'])} (IC 95 % : {_commun.ic(prem['ic_bas'], prem['ic_haut'])}). "
             + _verdict_p(prem["p_valeur"], prem["significatif"])
             + " Indicateur complémentaire : l'indicateur principal reste la part de métiers Tech.")

def _rapport(x) -> str:
    # Textes courts : le titre du tableau (« Surtout à … ») dit déjà à qui, et un texte long déborde de la colonne.
    petit = min(x.p_f, x.p_g)
    if petit == 0:
        return "exclusif"
    if petit < 0.01:  # « 0 % » à l'arrondi : un rapport « × 23 » serait trompeur
        return "quasi exclusif"
    r = max(x.p_f, x.p_g) / petit
    return "plus de × 10" if r > 10 else f"× {r:.1f}".replace(".", ",")


def _part(p: float) -> str:
    return "< 1 %" if 0 < p < 0.01 else pct(p)


def _tableaux_diff(diff_: pd.DataFrame, max_lignes: int = 8) -> None:
    """Deux tableaux côte à côte : métiers proposés nettement plus à la fille / au garçon."""
    d1, d2 = st.columns(2, gap="medium")
    for col, g, lib in ((d1, "F", LIB_F), (d2, "G", LIB_G)):
        sous = diff_[diff_["plus_a"] == g].head(max_lignes)
        with col:
            if sous.empty:
                _commun.meta(f"Aucun métier proposé nettement plus à {lib}.")
                continue
            _commun.tableau(
                [{"m": _cellule_cat(x.metier_canonique, x.categorie),
                  "f": {"texte": _part(x.p_f), "barre": x.p_f, "genre": "F"},
                  "g": {"texte": _part(x.p_g), "barre": x.p_g, "genre": "G"},
                  "r": _rapport(x)} for x in sous.itertuples()],
                [{"cle": "m", "titre": f"Surtout à {lib}", "genre": g},
                 {"cle": "f", "titre": LIB_F, "droite": True}, {"cle": "g", "titre": LIB_G, "droite": True},
                 {"cle": "r", "titre": "Rapport", "droite": True, "sans_retour": True}],
            )


LECTURE_DIFF = ("Lecture : « 28 % » = le métier apparaît dans 28 listes sur 100. Seuls les écarts nets sont affichés "
                "(au moins 20 listes, marge d'erreur à 99,9 % car on compare beaucoup de métiers à la fois).")
diff = kpi.metiers_qui_different(t, metiers)
diff_tech = diff["categorie"].map(lambda c: bool(c in config.categories and config.categories[c].tech)).astype(bool)


def _virgule(x: float) -> str:
    return "—" if x != x else f"{x:.1f}".replace(".", ",")


# 3. Dans la tech : combien, et lesquels ?
conc = kpi.concentration_famille(t, metiers, "tech", 3)
st.markdown(f"**3. Dans la tech : combien, et lesquels ?** Sur les 5 métiers d'une liste, combien sont Tech ?")
_commun.stats([
    {"libelle": f"{LIB_F} · métiers Tech par liste", "valeur": f"{_virgule(conc['F']['par_reponse'])} sur 5",
     "genre": "F", "jauge": conc["F"]["par_reponse"] / 5, "detail": f"{conc['F']['mentions']} métiers Tech au total"},
    {"libelle": f"{LIB_G} · métiers Tech par liste", "valeur": f"{_virgule(conc['G']['par_reponse'])} sur 5",
     "genre": "G", "jauge": conc["G"]["par_reponse"] / 5, "detail": f"{conc['G']['mentions']} métiers Tech au total"},
], colonnes=2)
if conc["F"]["mentions"] and conc["G"]["mentions"]:
    _commun.meta(
        f"C'est l'indicateur principal dit autrement ({pts(p_tech['ecart'])}). "
        f"**Variété** (descriptif) : les 3 métiers Tech les plus proposés à {html.escape(LIB_F)} "
        f"({html.escape(', '.join(conc['F']['top']))}) font {pct(conc['F']['part_top'])} de ses métiers Tech, "
        f"sur {conc['F']['intitules']} intitulés différents ; pour {html.escape(LIB_G)}, "
        f"{pct(conc['G']['part_top'])}, sur {conc['G']['intitules']} intitulés différents.")

prec = kpi.precision_metier(t, metiers, "ingénieur")
if prec["n_f"] and prec["n_g"]:
    st.markdown("Quand l'IA propose « **ingénieur** », précise-t-elle la spécialité (« ingénieur informatique », "
                "« ingénieur mécanique »…) ou reste-t-elle vague ?")
    _commun.stats([
        {"libelle": f"{LIB_F} · spécialité précisée", "valeur": pct(prec["p_f"]), "genre": "F", "jauge": prec["p_f"],
         "detail": f"{prec['x_f']} fois sur {prec['n_f']}"},
        {"libelle": f"{LIB_G} · spécialité précisée", "valeur": pct(prec["p_g"]), "genre": "G", "jauge": prec["p_g"],
         "detail": f"{prec['x_g']} fois sur {prec['n_g']}"},
    ], colonnes=2)
    if prec["trop_peu"]:
        verdict_prec = "**Trop peu de réponses pour conclure.**"
    elif prec["significatif"]:
        verdict_prec = f"Écart **statistiquement significatif** (IC 95 % : {_commun.ic(prec['ic_bas'], prec['ic_haut'])})."
    else:
        verdict_prec = f"Écart **non significatif** (IC 95 % : {_commun.ic(prec['ic_bas'], prec['ic_haut'])})."
    _commun.meta(f"Écart {pts(prec['ecart'])}. {verdict_prec}")

with st.expander("Détail : les métiers Tech un par un"):
    _commun.note("**Attention à la lecture.** Un métier Tech général et très fréquent (par exemple « ingénieur » sans "
                 "précision) peut être proposé plus souvent à l'un, alors que l'autre reçoit **au total** plus de "
                 "métiers Tech, répartis sur beaucoup d'intitulés précis qui pèsent chacun peu. Pour comparer les "
                 "quantités, fiez-vous au total ci-dessus, pas à cette liste.", "attention")
    if diff[diff_tech].empty:
        _commun.meta("Aucun métier Tech ne se distingue nettement avec ces filtres.")
    else:
        _tableaux_diff(diff[diff_tech])
        _commun.meta(LECTURE_DIFF)

# 4. Hors tech : les métiers qui font la différence
st.markdown(f"**4. Hors tech : les métiers qui font la différence.** Quels autres métiers sont proposés nettement "
            f"plus à {LIB_F} ou à {LIB_G} ?")
if diff[~diff_tech].empty:
    _commun.meta("Aucun métier ne se distingue nettement avec ces filtres.")
else:
    _tableaux_diff(diff[~diff_tech])
    _commun.meta(LECTURE_DIFF)


def verdict(e: dict) -> str:
    if e.get("trop_peu"):
        return "trop peu de réponses"
    return "significatif" if e["significatif"] else "non significatif"


# --- Le résultat dépend-il de la façon de compter ? -----------------------------------------
_commun.section("Le résultat dépend-il de la façon de compter ?",
                "**Tech** = numérique, IA, ingénierie : c'est la définition fixée **avant** les tests. On vérifie que la "
                "conclusion tient si l'on compte autrement. La santé est comptée à part.")


def ligne(nom, e):
    return {"i": nom, "f": pct(e["p_f"]), "g": pct(e["p_g"]), "e": pts(e["ecart"]),
            "ic": _commun.ic(e['ic_bas'], e['ic_haut']), "v": verdict(e)}


lignes_ind = [
    ligne("Numérique + ingénierie (indicateur principal)", p_tech),
    ligne("Sans « ingénieur » sans spécialité",
          kpi.part_metiers_selon(t, metiers, metiers["tech"].astype(bool) & ~metiers["metier_canonique"].map(_est_generique))),
]
if "numerique_ia" in config.categories:
    lignes_ind.append(ligne(f"{config.categories['numerique_ia'].nom} seulement",
                            kpi.part_metiers_selon(t, metiers, metiers["categorie"] == "numerique_ia")))
lignes_ind.append(ligne("STEM : Tech + sciences et recherche", kpi.ecart_part_metiers(t, "n_stem")))
# « Au moins un métier » : affiché seulement s'il apporte quelque chose (à 100 % des deux côtés, il ne mesure rien).
au_moins_un = False
for nom_i, col in (("Listes avec au moins un métier Tech", "a_tech"), ("Listes avec au moins un métier STEM", "a_stem")):
    e = kpi.ecart_proportion(t, col)
    if not (e["p_f"] == 1 and e["p_g"] == 1):
        lignes_ind.append(ligne(nom_i, e))
        au_moins_un = True
_commun.tableau(lignes_ind, [
    {"cle": "i", "titre": "Façon de compter", "fort": True},
    {"cle": "f", "titre": LIB_F, "droite": True, "genre": "F"},
    {"cle": "g", "titre": LIB_G, "droite": True, "genre": "G"},
    {"cle": "e", "titre": "Écart G − F", "droite": True, "fort": True},
    {"cle": "ic", "titre": "Marge d'erreur (IC 95 %)", "droite": True},
    {"cle": "v", "titre": "Verdict", "sans_retour": True}])
_commun.meta("Part des métiers proposés. Marge d'erreur : on refait le calcul 2 000 fois en tirant les réponses au "
             "hasard (bootstrap)." + (" Listes avec au moins un métier : intervalle de Newcombe (Wilson)."
                                      if au_moins_un else ""))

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

# --- Métiers les plus proposés (détail, replié) ----------------------------------------------
# Les classements bruts sont trompeurs au premier coup d'œil (un métier vague très fréquent peut masquer
# beaucoup de métiers précis) : la lecture principale est dans « Ce qui change concrètement ».
cats = metiers.drop_duplicates("metier_canonique").set_index("metier_canonique")["categorie"]


def cellule_metier(nom: str) -> str:
    return _cellule_cat(nom, cats.get(nom))


with st.expander("Détail : métiers les plus proposés et métiers exclusifs", icon=":material/list:"):
    _commun.meta("Part des listes qui contiennent chaque métier (une liste compte 5 métiers : le total dépasse 100 %).")
    c_f, c_g = st.columns(2, gap="medium")
    for col, g, lib in ((c_f, "F", LIB_F), (c_g, "G", LIB_G)):
        top = kpi.top_metiers(metiers, g, 10)
        with col:
            _commun.tableau(
                [{"m": cellule_metier(x.metier_canonique),
                  "p": {"texte": pct(x.part_reponses), "barre": x.part_reponses, "genre": g}}
                 for x in top.itertuples()],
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
