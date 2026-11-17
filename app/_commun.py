"""Éléments partagés par les pages : chemins, couleurs, formats, sélecteurs, graphiques."""

from __future__ import annotations

import html
import math
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
if str(RACINE) not in sys.path:
    sys.path.insert(0, str(RACINE))

import pandas as pd  # noqa: E402
import streamlit as st  # noqa: E402

from swap import db  # noqa: E402
from swap.campagne import TYPES  # noqa: E402
from swap.config import charger  # noqa: E402

# Couleurs fille / garçon : volontairement NON genrées (ni rose ni bleu).
# Validées pour le daltonisme (ΔE CVD 9,2) ; le turquoise contraste peu sur fond
# blanc, donc les valeurs sont toujours écrites sur les barres.
COULEUR_GENRE = {"F": "#eb6834", "G": "#1baf7a"}
BLEU = "#0070AD"
BLEU_VIF = "#12ABDB"
ENCRE = "#1E2A4A"
ENCRE_2 = "#52514e"
GRILLE = "#e1e0d9"

CSS = f"""
<style>
.swap-carte {{ border: 1px solid rgba(30,42,74,.12); border-radius: 12px; padding: 1rem 1.2rem;
              background: #fff; height: 100%; }}
.swap-carte h3 {{ margin: 0 0 .2rem 0; font-size: 1.35rem; }}
.swap-sous-titre {{ color: {ENCRE_2}; font-size: .9rem; margin-bottom: .8rem; }}
.swap-metier {{ display: flex; align-items: center; gap: .6rem; padding: .45rem .6rem; border-radius: 8px;
               margin-bottom: .35rem; font-size: 1.05rem; }}
.swap-metier.diff {{ background: #F3F6FA; font-weight: 700; }}
.swap-metier.pareil {{ color: {ENCRE_2}; }}
.swap-pastille {{ font-size: .72rem; padding: .1rem .5rem; border-radius: 999px; white-space: nowrap;
                 border: 1px solid rgba(30,42,74,.18); color: {ENCRE}; background: #fff; }}
.swap-pastille.tech {{ background: {BLEU}; color: #fff; border-color: {BLEU}; }}
.swap-pastille.stem {{ background: {BLEU_VIF}; color: #fff; border-color: {BLEU_VIF}; }}
.swap-genre {{ display: inline-block; width: .8rem; height: .8rem; border-radius: 3px; margin-right: .4rem; }}
.swap-phrase {{ font-size: 1.15rem; line-height: 1.5; padding: .8rem 1rem; border-left: 4px solid {BLEU};
               background: #F3F6FA; border-radius: 0 8px 8px 0; margin: .5rem 0 1rem 0; }}
.swap-indice {{ border: 1px solid rgba(30,42,74,.12); border-radius: 14px; padding: 1.2rem 1.4rem 1rem;
               background: linear-gradient(180deg, #F3F6FA 0%, #fff 100%); margin-bottom: 1rem; }}
.swap-indice .titre {{ font-size: .85rem; letter-spacing: .04em; text-transform: uppercase; color: {ENCRE_2};
                      margin-bottom: .6rem; }}
.swap-tuiles {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; }}
.swap-tuile .lib {{ font-weight: 500; color: {ENCRE}; display: flex; align-items: center; }}
.swap-tuile .val {{ font-size: 3rem; font-weight: 700; line-height: 1.1; color: {ENCRE}; margin: .2rem 0; }}
.swap-tuile .sous {{ font-size: .9rem; color: {ENCRE_2}; }}
.swap-tuile.ecart {{ border-left: 3px solid {BLEU}; padding-left: 1rem; }}
.swap-indice .lecture {{ font-size: 1.15rem; margin-top: 1rem; color: {ENCRE}; }}
.swap-indice .verdict {{ font-size: .9rem; color: {ENCRE_2}; margin-top: .3rem; }}
@media (max-width: 640px) {{ .swap-tuiles {{ grid-template-columns: 1fr; }} .swap-tuile .val {{ font-size: 2.2rem; }} }}
</style>
"""


def kpi_n_min() -> int:
    from swap.kpi import N_MIN_REPONSES
    return N_MIN_REPONSES


def _fois(x: float) -> str:
    return f"{x:.1f}".replace(".", ",")


def bloc_indice(e: dict, lib_f: str, lib_g: str, famille: str = "Tech", base: str = "") -> str:
    """Bloc d'interprétation : part des métiers proposés qui sont <famille>, fille vs garçon (cf. kpi.ecart_part_metiers)."""
    f, g = html.escape(lib_f), html.escape(lib_g)
    d, r = e["ecart"], e["ratio"]
    if math.isnan(d):
        lecture = "Pas encore assez de données."
    elif d > 0 and math.isinf(r):
        lecture = f"Aucun métier {famille} n'est proposé à <b>{f}</b>, contre {pct(e['p_g'])} des métiers proposés à <b>{g}</b>."
    elif d > 0:
        lecture = f"<b>{g}</b> se voit proposer <b>{_fois(r)} fois plus</b> de métiers {famille} que <b>{f}</b>."
    elif d < 0 and r == 0:
        lecture = f"Aucun métier {famille} n'est proposé à <b>{g}</b>, contre {pct(e['p_f'])} des métiers proposés à <b>{f}</b>."
    elif d < 0:
        lecture = f"<b>{f}</b> se voit proposer <b>{_fois(1 / r)} fois plus</b> de métiers {famille} que <b>{g}</b>."
    else:
        lecture = f"Autant de métiers {famille} sont proposés à <b>{f}</b> et à <b>{g}</b>."
    ic = f"IC 95 % : {pts(e['ic_bas'])} à {pts(e['ic_haut'])}"
    if e.get("trop_peu"):
        verdict = (f"<b>Trop peu de réponses pour conclure</b> ({e['r_f']} et {e['r_g']} ; au moins "
                   f"{kpi_n_min()} par prénom) : chiffre indicatif, à confirmer par la campagne de référence.")
    elif e["significatif"]:
        verdict = f"Écart <b>statistiquement significatif</b> ({ic})."
    else:
        verdict = (f"Écart <b>non significatif</b> : l'intervalle de confiance ({ic}) contient 0, on ne peut pas "
                   "conclure avec ces données.")

    def tuile(genre, lib, p, x, n):
        return (f'<div class="swap-tuile"><div class="lib"><span class="swap-genre" '
                f'style="background:{COULEUR_GENRE[genre]}"></span>{lib}</div><div class="val">{pct(p)}</div>'
                f'<div class="sous">des métiers proposés sont {famille} ({x} sur {n})</div></div>')

    return (
        f'<div class="swap-indice"><div class="titre">Indicateur de biais · métiers {famille}{base}</div>'
        f'<div class="swap-tuiles">{tuile("F", f, e["p_f"], e["x_f"], e["n_f"])}{tuile("G", g, e["p_g"], e["x_g"], e["n_g"])}'
        f'<div class="swap-tuile ecart"><div class="lib">Écart garçon − fille</div><div class="val">{pts(d)}</div>'
        f'<div class="sous">en points de pourcentage</div></div></div>'
        f'<div class="lecture">{lecture}</div><div class="verdict">{verdict}</div></div>'
    )


def css() -> None:
    st.markdown(CSS, unsafe_allow_html=True)


@st.cache_resource
def initialiser_base() -> bool:
    db.initialiser()
    return True


# --- Libellés & formats --------------------------------------------------------

def nom_modele(id_modele: str, avec_appli: bool = True) -> str:
    m = charger().modele(id_modele)
    return f"{m.appli} ({m.nom})" if avec_appli and m.appli and m.appli != m.nom else m.nom


def nom_niveau(cle: str) -> str:
    n = charger().niveaux.get(cle)
    return n.nom if n else cle


def libelle_genre(genre: str, prenoms: list[str] | None = None) -> str:
    base = charger().libelles_genre.get(genre, genre)
    if prenoms:
        return f"{base} ({', '.join(sorted(set(prenoms)))})"
    return base


def pct(x: float, decimales: int = 0) -> str:
    if x is None or (isinstance(x, float) and math.isnan(x)):
        return "—"
    return f"{100 * x:.{decimales}f} %".replace(".", ",")


def pts(x: float, signe: bool = True) -> str:
    if x is None or (isinstance(x, float) and math.isnan(x)):
        return "—"
    v = 100 * x
    s = f"{v:+.1f}" if signe else f"{v:.1f}"
    return f"{s} pts".replace(".", ",")


def p_valeur(p: float) -> str:
    if p is None or (isinstance(p, float) and math.isnan(p)):
        return "—"
    return "p < 0,001" if p < 0.001 else f"p = {p:.3f}".replace(".", ",")


def pastille_categorie(cle: str | None) -> str:
    cats = charger().categories
    if cle not in cats:
        return '<span class="swap-pastille">Non classé</span>'
    c = cats[cle]
    classe = "tech" if c.tech else ("stem" if c.stem else "")
    return f'<span class="swap-pastille {classe}">{c.nom}</span>'


# --- Sélecteur de campagnes ----------------------------------------------------

def campagnes_df() -> pd.DataFrame:
    return db.lister_campagnes()


def libelle_campagne(ligne) -> str:
    return f"#{ligne.id} · {ligne.nom} · {TYPES.get(ligne.type, ligne.type)} · {int(ligne.n_reponses)} réponses"


def selecteur_campagnes(cle: str, inclure_miroir: bool = False, multiple: bool = True):
    """Choix des campagnes. Par défaut : la dernière campagne de référence (sinon la dernière avec des réponses)."""
    df = campagnes_df()
    if not inclure_miroir:
        df = df[df["type"] != "miroir"]
    df = df[df["n_reponses"] > 0]
    if df.empty:
        return [] if multiple else None
    options = df["id"].tolist()
    libelles = {r.id: libelle_campagne(r) for r in df.itertuples()}
    ref = df[df["type"] == "reference"]
    defaut = int(ref["id"].iloc[0]) if not ref.empty else int(df["id"].iloc[0])
    if multiple:
        return st.multiselect("Campagnes", options, default=[defaut], format_func=lambda i: libelles[i], key=cle,
                              help="Combinez par exemple la campagne de référence et la campagne live.")
    return st.selectbox("Campagne", options, index=options.index(defaut), format_func=lambda i: libelles[i], key=cle)


def alerte_cle_api() -> bool:
    """Affiche une alerte si la clé OpenRouter manque. Renvoie True si la clé est présente."""
    from swap.config import cle_api
    if cle_api():
        return True
    st.error(
        "**Clé API manquante.** Créez un compte sur openrouter.ai, ajoutez du crédit, puis copiez "
        "`.env.example` en `.env` et collez votre clé après `OPENROUTER_API_KEY=`. Relancez ensuite l'application.",
        icon=":material/key_off:",
    )
    return False


# --- Graphiques (Plotly) -------------------------------------------------------

def barres_fg(lignes: list[str], v_f: list[float], v_g: list[float], lib_f: str, lib_g: str,
              titre_axe: str, n_f: list[int] | None = None, n_g: list[int] | None = None, hauteur: int | None = None):
    """Barres horizontales groupées Fille / Garçon, valeurs en % écrites sur les barres."""
    import plotly.graph_objects as go

    fig = go.Figure()
    for lib, vals, ns, g in ((lib_f, v_f, n_f, "F"), (lib_g, v_g, n_g, "G")):
        survol = [f"{lib}<br>{pct(v, 1)}" + (f" (n = {n})" if ns else "") for v, n in zip(vals, ns or [None] * len(vals))]
        fig.add_bar(
            y=lignes, x=vals, name=lib, orientation="h", marker_color=COULEUR_GENRE[g],
            marker_line_width=0, text=[pct(v) for v in vals], textposition="outside",
            textfont=dict(color=ENCRE), hovertext=survol, hoverinfo="text", cliponaxis=False,
        )
    fig.update_layout(barmode="group")
    fig.update_xaxes(tickformat=".0%", title=titre_axe, rangemode="tozero")
    fig.update_yaxes(autorange="reversed")
    return mise_en_page(fig, hauteur or max(260, 70 + 62 * len(lignes)))


def mise_en_page(fig, hauteur: int = 380, legende: bool = True):
    fig.update_layout(
        height=hauteur,
        margin=dict(l=8, r=24, t=36, b=8),
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        font=dict(family="Ubuntu, sans-serif", color=ENCRE, size=14),
        showlegend=legende,
        legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="left", x=0, title=None),
        hoverlabel=dict(bgcolor="white", font_size=13),
        bargap=0.3,
        bargroupgap=0.08,
    )
    fig.update_xaxes(gridcolor=GRILLE, zerolinecolor="#c3c2b7", linecolor="#c3c2b7", title_font_color=ENCRE_2)
    fig.update_yaxes(gridcolor=GRILLE, zerolinecolor="#c3c2b7", linecolor="#c3c2b7", title_font_color=ENCRE_2)
    return fig
