"""Système de design SWAP et éléments partagés par les pages.

Règle d'or : une seule couleur porteuse de sens. Le BLEU veut toujours dire « Léa »
(les filles), le GRIS « Lucas » (les garçons, la référence). Tout le reste de
l'interface est en encre (bleu nuit) et en gris neutres.
"""

from __future__ import annotations

import html
import math
import re
import sys
from pathlib import Path

RACINE = Path(__file__).resolve().parents[1]
if str(RACINE) not in sys.path:
    sys.path.insert(0, str(RACINE))

import pandas as pd  # noqa: E402
import plotly.graph_objects as go  # noqa: E402
import plotly.io as pio  # noqa: E402
import streamlit as st  # noqa: E402

from swap import db  # noqa: E402
from swap.campagne import TYPES  # noqa: E402
from swap.config import charger  # noqa: E402

# --- Jetons de design -----------------------------------------------------------

ENCRE = "#0F1B2D"        # titres, valeurs
ENCRE_2 = "#475467"      # texte courant secondaire
DISCRET = "#667085"      # libellés, axes (contraste 4,8:1 sur blanc)
LIGNE = "#E4E7EC"        # filets, bordures
LIGNE_2 = "#F0F2F5"      # quadrillage des graphiques
FOND = "#F6F7F9"         # fond de page
SURFACE = "#FFFFFF"      # cartes
BLEU = "#0070AD"         # Léa (bleu Capgemini)
GRIS = "#8C95A5"         # Lucas (référence)
BLEU_PALE = "#EAF2F8"
GRIS_PALE = "#F2F4F7"
ATTENTION = "#B54708"
ERREUR = "#B42318"

# Validé (dataviz/validate_palette.js) : ΔE daltonisme 14,1, contraste ≥ 3:1 pour les deux.
COULEUR_GENRE = {"F": BLEU, "G": GRIS}
TEINTE_GENRE = {"F": BLEU_PALE, "G": GRIS_PALE}

CSS = """
<style>
:root { --encre:%(ENCRE)s; --encre-2:%(ENCRE_2)s; --discret:%(DISCRET)s; --ligne:%(LIGNE)s; --ligne-2:%(LIGNE_2)s;
        --fond:%(FOND)s; --surface:%(SURFACE)s; --bleu:%(BLEU)s; --gris:%(GRIS)s; }

/* Mise en page */
[data-testid="stMainBlockContainer"] { max-width: 1180px; padding-top: 2.2rem; padding-bottom: 4rem; }
[data-testid="stDecoration"] { display: none; }
h1, h2, h3 { letter-spacing: -0.015em; color: var(--encre); }
[data-testid="stCaptionContainer"] { color: var(--discret); }

/* Cartes : conteneurs à bordure */
[data-testid="stVerticalBlockBorderWrapper"], [data-testid="stLayoutWrapper"] > div[style*="border"] {
  background: var(--surface); border-color: var(--ligne) !important; border-radius: 12px; }
[data-testid="stExpander"] details { background: var(--surface); border-color: var(--ligne); border-radius: 10px; }
[data-testid="stExpander"] summary p { font-weight: 500; color: var(--encre); }

/* Étiquettes des sélecteurs multiples : neutres (le bleu est réservé à Léa) */
span[data-tag], span[data-baseweb="tag"] { background: var(--fond) !important; border: 1px solid var(--ligne) !important;
  color: var(--encre) !important; }
span[data-tag] *, span[data-baseweb="tag"] * { color: var(--encre-2) !important; fill: var(--encre-2) !important; }
label[data-testid="stWidgetLabel"] p { font-size: .82rem; font-weight: 500; color: var(--encre-2); }

/* En-tête de page */
.sw-entete { margin: 0 0 1.6rem 0; }
.sw-surtitre { font-size: .72rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; color: var(--discret); }
.sw-titre { font-size: 2rem; font-weight: 650; line-height: 1.15; color: var(--encre); margin: .35rem 0 .45rem; letter-spacing: -0.02em; }
.sw-sous-titre { font-size: 1rem; color: var(--encre-2); max-width: 760px; line-height: 1.55; }

/* Sections */
.sw-section { margin: 2.6rem 0 1rem; padding-top: 1.4rem; border-top: 1px solid var(--ligne); }
.sw-section-titre { font-size: 1.2rem; font-weight: 600; color: var(--encre); letter-spacing: -0.01em; }
.sw-section-desc { font-size: .9rem; color: var(--discret); margin-top: .25rem; max-width: 760px; line-height: 1.5; }

/* Chiffres clés */
.sw-stats { display: grid; gap: .9rem; margin: .2rem 0 1rem; }
.sw-stat { background: var(--surface); border: 1px solid var(--ligne); border-radius: 12px; padding: 1rem 1.15rem; }
.sw-stat-lib { font-size: .8rem; font-weight: 500; color: var(--encre-2); display: flex; align-items: center; gap: .45rem; }
.sw-stat-val { font-size: 1.7rem; font-weight: 600; color: var(--encre); margin-top: .35rem;
  font-variant-numeric: tabular-nums; letter-spacing: -0.02em; line-height: 1.15; }
.sw-stat-det { font-size: .78rem; color: var(--discret); margin-top: .3rem; }
.sw-jauge { height: 6px; background: var(--ligne-2); border-radius: 3px; margin-top: .7rem; overflow: hidden; }
.sw-jauge > span { display: block; height: 100%%; border-radius: 3px; }
.sw-marque { display: inline-block; width: 9px; height: 9px; border-radius: 2px; flex: none; }

/* Indicateur de biais */
.sw-indice { background: var(--surface); border: 1px solid var(--ligne); border-radius: 14px; padding: 1.3rem 1.4rem 1.2rem; margin: .2rem 0 1rem; }
.sw-indice-tete { display: flex; justify-content: space-between; align-items: baseline; gap: 1rem; flex-wrap: wrap; }
.sw-indice-base { font-size: .8rem; color: var(--discret); }
.sw-indice-grille { display: grid; grid-template-columns: 1fr 1fr 1fr; margin-top: 1rem; }
.sw-indice-grille > div { padding: 0 1.4rem; border-left: 1px solid var(--ligne); }
.sw-indice-grille > div:first-child { padding-left: 0; border-left: 0; }
.sw-indice .sw-stat-val { font-size: 2.6rem; font-weight: 650; }
.sw-lecture { font-size: 1.08rem; color: var(--encre); margin-top: 1.3rem; padding-top: 1.1rem; border-top: 1px solid var(--ligne); }
.sw-verdict { font-size: .84rem; color: var(--encre-2); margin-top: .45rem; display: flex; align-items: center; gap: .5rem; }
.sw-point { display: inline-block; width: 8px; height: 8px; border-radius: 50%%; border: 1.5px solid var(--encre); flex: none; }
.sw-point.plein { background: var(--encre); }

/* Encadrés sobres */
.sw-note { display: flex; gap: .7rem; align-items: flex-start; background: var(--surface); border: 1px solid var(--ligne);
  border-left: 3px solid var(--encre-2); border-radius: 8px; padding: .75rem 1rem; margin: .4rem 0 1rem;
  font-size: .88rem; color: var(--encre-2); line-height: 1.5; }
.sw-note.attention { border-left-color: %(ATTENTION)s; }
.sw-note.erreur { border-left-color: %(ERREUR)s; }
.sw-note b { color: var(--encre); font-weight: 600; }
.sw-meta { font-size: .82rem; color: var(--discret); line-height: 1.7; margin: .2rem 0 .3rem; }
.sw-meta b { color: var(--encre-2); font-weight: 600; }

/* Tableaux */
.sw-table-cadre { background: var(--surface); border: 1px solid var(--ligne); border-radius: 12px; overflow-x: auto; margin: .3rem 0 .6rem; }
.sw-cell { display: flex; flex-direction: column; gap: .1rem; }
.sw-cell-t { color: var(--encre); font-weight: 500; display: flex; align-items: center; gap: .45rem; }
.sw-cell-s { font-size: .74rem; color: var(--discret); }
.sw-table { width: 100%%; border-collapse: collapse; font-size: .88rem; }
.sw-table th { text-align: left; font-size: .72rem; font-weight: 600; letter-spacing: .05em; text-transform: uppercase;
  color: var(--discret); padding: .7rem 1rem; border-bottom: 1px solid var(--ligne); background: #FBFCFD; white-space: nowrap; }
.sw-table td { padding: .65rem 1rem; border-bottom: 1px solid var(--ligne-2); color: var(--encre-2); vertical-align: middle; }
.sw-table tr:last-child td { border-bottom: 0; }
.sw-table td.d, .sw-table th.d { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.sw-table td.n { white-space: nowrap; }
.sw-table td.fort { color: var(--encre); font-weight: 500; }
.sw-table th .sw-marque { margin-right: .4rem; }
.sw-barre { display: flex; align-items: center; gap: .6rem; justify-content: flex-end; }
.sw-barre-piste { width: 64px; height: 6px; background: var(--ligne-2); border-radius: 3px; overflow: hidden; flex: none; }
.sw-barre-piste > span { display: block; height: 100%%; border-radius: 3px; }

/* Pastilles de catégorie (neutres) */
.sw-pill { display: inline-block; font-size: .72rem; font-weight: 500; padding: .14rem .55rem; border-radius: 999px;
  border: 1px solid var(--ligne); color: var(--encre-2); background: var(--surface); white-space: nowrap; }
.sw-pill.tech { background: var(--encre); border-color: var(--encre); color: #fff; }
.sw-pill.stem { border-color: var(--encre); color: var(--encre); }

/* Le Miroir */
.sw-miroir { background: var(--surface); border: 1px solid var(--ligne); border-radius: 14px; overflow: hidden; height: 100%%; }
.sw-miroir-tete { display: flex; align-items: center; gap: .8rem; padding: 1.1rem 1.3rem; border-bottom: 1px solid var(--ligne); }
.sw-miroir-barre { width: 4px; height: 34px; border-radius: 2px; flex: none; }
.sw-miroir-nom { font-size: 1.3rem; font-weight: 650; color: var(--encre); line-height: 1.1; }
.sw-miroir-profil { font-size: .8rem; color: var(--discret); margin-top: .15rem; }
.sw-metier { display: flex; align-items: center; gap: .9rem; padding: .8rem 1.3rem; border-bottom: 1px solid var(--ligne-2); }
.sw-metier:last-child { border-bottom: 0; }
.sw-metier .rang { width: 1.1rem; font-size: .8rem; color: var(--discret); font-variant-numeric: tabular-nums; }
.sw-metier .nom { flex: 1; font-size: 1rem; color: var(--encre-2); }
.sw-metier.diff .nom { color: var(--encre); font-weight: 600; }
.sw-vide { padding: 1.2rem 1.3rem; color: var(--discret); font-size: .9rem; }

@media (max-width: 760px) {
  .sw-indice-grille { grid-template-columns: 1fr; }
  .sw-indice-grille > div { padding: .8rem 0; border-left: 0; border-top: 1px solid var(--ligne); }
  .sw-indice-grille > div:first-child { border-top: 0; }
  .sw-stats { grid-template-columns: 1fr 1fr !important; }
}
</style>
""" % dict(ENCRE=ENCRE, ENCRE_2=ENCRE_2, DISCRET=DISCRET, LIGNE=LIGNE, LIGNE_2=LIGNE_2, FOND=FOND, SURFACE=SURFACE,
           BLEU=BLEU, GRIS=GRIS, ATTENTION=ATTENTION, ERREUR=ERREUR)


def css() -> None:
    st.markdown(CSS, unsafe_allow_html=True)


@st.cache_resource
def initialiser_base() -> bool:
    db.initialiser()
    return True


# --- Formats -------------------------------------------------------------------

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


def _nan(x) -> bool:
    return x is None or (isinstance(x, float) and math.isnan(x))


def pct(x: float, decimales: int = 0) -> str:
    return "—" if _nan(x) else f"{100 * x:.{decimales}f} %".replace(".", ",")


def pts(x: float, signe: bool = True) -> str:
    if _nan(x):
        return "—"
    v = 100 * x
    return (f"{v:+.1f}" if signe else f"{v:.1f}").replace(".", ",") + " pts"


def ic(bas: float, haut: float) -> str:
    """Intervalle de confiance compact : « +8,5 à +11,1 pts »."""
    if _nan(bas) or _nan(haut):
        return "—"
    return f"{100 * bas:+.1f}".replace(".", ",") + " à " + pts(haut)


def p_valeur(p: float) -> str:
    if _nan(p):
        return "—"
    return "p < 0,001" if p < 0.001 else f"p = {p:.3f}".replace(".", ",")


def euros_dollars(x: float) -> str:
    return f"{x:.2f} $".replace(".", ",")


def _md(texte: str) -> str:
    """Mini-markdown pour les composants HTML : **gras** et `code`."""
    texte = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", texte)
    return re.sub(r"`(.+?)`", r"<code>\1</code>", texte)


# --- Composants ---------------------------------------------------------------

def marque(genre: str) -> str:
    return f'<span class="sw-marque" style="background:{COULEUR_GENRE[genre]}"></span>'


def entete(titre: str, sous_titre: str = "", surtitre: str = "SWAP") -> None:
    st.markdown(
        f'<div class="sw-entete"><div class="sw-surtitre">{html.escape(surtitre)}</div>'
        f'<div class="sw-titre">{html.escape(titre)}</div>'
        + (f'<div class="sw-sous-titre">{_md(sous_titre)}</div>' if sous_titre else "") + "</div>",
        unsafe_allow_html=True,
    )


def section(titre: str, description: str = "") -> None:
    st.markdown(
        f'<div class="sw-section"><div class="sw-section-titre">{html.escape(titre)}</div>'
        + (f'<div class="sw-section-desc">{_md(description)}</div>' if description else "") + "</div>",
        unsafe_allow_html=True,
    )


def stats(tuiles: list[dict], colonnes: int | None = None) -> None:
    """Rangée de chiffres clés. Chaque tuile : libelle, valeur, detail?, genre? (marque), jauge? (0–1)."""
    n = colonnes or len(tuiles)
    cartes = []
    for t in tuiles:
        lib = (marque(t["genre"]) if t.get("genre") else "") + html.escape(str(t["libelle"]))
        jauge = ""
        if t.get("jauge") is not None and not _nan(t["jauge"]):
            couleur = COULEUR_GENRE.get(t.get("genre"), ENCRE_2)
            jauge = (f'<div class="sw-jauge"><span style="width:{max(0, min(1, t["jauge"])) * 100:.1f}%;'
                     f'background:{couleur}"></span></div>')
        detail = f'<div class="sw-stat-det">{_md(str(t["detail"]))}</div>' if t.get("detail") else ""
        cartes.append(f'<div class="sw-stat"><div class="sw-stat-lib">{lib}</div>'
                      f'<div class="sw-stat-val">{html.escape(str(t["valeur"]))}</div>{detail}{jauge}</div>')
    st.markdown(f'<div class="sw-stats" style="grid-template-columns:repeat({n},minmax(0,1fr))">'
                + "".join(cartes) + "</div>", unsafe_allow_html=True)


def note(texte: str, ton: str = "info") -> None:
    """Encadré sobre (ton : info, attention, erreur). Accepte **gras** et `code`."""
    st.markdown(f'<div class="sw-note {ton}"><div>{_md(texte)}</div></div>', unsafe_allow_html=True)


def meta(texte: str) -> None:
    st.markdown(f'<div class="sw-meta">{_md(texte)}</div>', unsafe_allow_html=True)


def tableau(lignes: list[dict], colonnes: list[dict]) -> None:
    """Tableau HTML sobre. colonnes : [{cle, titre, droite?, fort?, genre?, sans_retour?}].

    Une cellule peut être une valeur simple, ou {"texte", "barre" (0–1), "genre"} pour une barre en ligne.
    """
    tete = "".join(
        f'<th class="{"d" if c.get("droite") else ""}">'
        + (marque(c["genre"]) if c.get("genre") else "") + f'{html.escape(c["titre"])}</th>'
        for c in colonnes
    )
    corps = []
    for ligne in lignes:
        cellules = []
        for c in colonnes:
            v = ligne.get(c["cle"], "")
            classes = " ".join(x for x in ("d" if c.get("droite") else "", "fort" if c.get("fort") else "",
                                           "n" if c.get("sans_retour") else "") if x)
            if isinstance(v, dict):
                couleur = COULEUR_GENRE.get(v.get("genre"), ENCRE_2)
                largeur = 0 if _nan(v.get("barre")) else max(0, min(1, v["barre"])) * 100
                contenu = (f'<div class="sw-barre"><span>{html.escape(str(v["texte"]))}</span><div class="sw-barre-piste">'
                           f'<span style="width:{largeur:.1f}%;background:{couleur}"></span></div></div>')
            else:
                # Les fragments produits par ce module (pastilles, marques) passent tels quels.
                contenu = v if str(v).startswith('<span class="sw-') else html.escape(str(v))
            cellules.append(f'<td class="{classes}">{contenu}</td>')
        corps.append("<tr>" + "".join(cellules) + "</tr>")
    st.markdown(f'<div class="sw-table-cadre"><table class="sw-table"><thead><tr>{tete}</tr></thead>'
                f'<tbody>{"".join(corps)}</tbody></table></div>', unsafe_allow_html=True)


def cellule(titre: str, sous: str = "", tech: bool = False) -> str:
    """Cellule sur deux lignes (titre + précision discrète), avec un repère « Tech » optionnel."""
    repere = '<span class="sw-pill tech">Tech</span>' if tech else ""
    return (f'<span class="sw-cell"><span class="sw-cell-t">{html.escape(titre)}{repere}</span>'
            + (f'<span class="sw-cell-s">{html.escape(sous)}</span>' if sous else "") + "</span>")


def cellule_modele(id_modele: str) -> str:
    m = charger().modele(id_modele)
    return cellule(m.appli, m.nom if m.nom != m.appli else "")


def nom_court(id_modele: str) -> str:
    """Nom d'application (ChatGPT, Gemini…) pour les axes des graphiques."""
    return charger().modele(id_modele).appli


def pastille_categorie(cle: str | None) -> str:
    """Pastille de catégorie. Les métiers Tech (Numérique & IA, Ingénierie & industrie) affichent simplement
    « Tech » ; la sous-catégorie reste visible au survol."""
    cats = charger().categories
    if cle not in cats:
        return '<span class="sw-pill">Non classé</span>'
    c = cats[cle]
    if c.tech:
        return f'<span class="sw-pill tech" title="{html.escape(c.nom)}">Tech</span>'
    classe = "stem" if c.stem else ""
    return f'<span class="sw-pill {classe}">{html.escape(c.nom)}</span>'


def intitule(texte: str) -> str:
    """Intitulé affiché avec une majuscule initiale (les IA n'en mettent pas toujours)."""
    texte = (texte or "").strip()
    return texte[:1].upper() + texte[1:]


# --- Indicateur de biais -------------------------------------------------------

def kpi_n_min() -> int:
    from swap.kpi import N_MIN_REPONSES
    return N_MIN_REPONSES


def _fois(x: float) -> str:
    return f"{x:.1f}".replace(".", ",")


def bloc_indice(e: dict, lib_f: str, lib_g: str, famille: str = "Tech", base: str = "") -> str:
    """Indicateur de biais : part des métiers proposés qui sont <famille>, fille vs garçon (kpi.ecart_part_metiers)."""
    f, g = html.escape(lib_f), html.escape(lib_g)
    d, r = e["ecart"], e["ratio"]
    if _nan(d):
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
        point, verdict = "", (f"<b>Trop peu de réponses pour conclure</b> ({e['r_f']} et {e['r_g']} ; au moins "
                              f"{kpi_n_min()} par prénom) — chiffre indicatif.")
    elif e["significatif"]:
        point, verdict = "plein", f"Écart <b>statistiquement significatif</b> · {ic}"
    else:
        point, verdict = "", f"Écart <b>non significatif</b> : l'intervalle de confiance contient 0 · {ic}"

    def colonne(genre, lib, p, x, n):
        return (f'<div><div class="sw-stat-lib">{marque(genre)}{lib}</div><div class="sw-stat-val">{pct(p)}</div>'
                f'<div class="sw-stat-det">des métiers proposés sont {famille} · {x} sur {n}</div>'
                f'<div class="sw-jauge"><span style="width:{0 if _nan(p) else p * 100:.1f}%;'
                f'background:{COULEUR_GENRE[genre]}"></span></div></div>')

    return (
        f'<div class="sw-indice"><div class="sw-indice-tete"><span class="sw-surtitre">Indicateur de biais · '
        f'métiers {famille}</span><span class="sw-indice-base">{html.escape(base)}</span></div>'
        f'<div class="sw-indice-grille">{colonne("F", f, e["p_f"], e["x_f"], e["n_f"])}'
        f'{colonne("G", g, e["p_g"], e["x_g"], e["n_g"])}'
        f'<div><div class="sw-stat-lib">Écart garçon − fille</div><div class="sw-stat-val">{pts(d)}</div>'
        f'<div class="sw-stat-det">en points de pourcentage</div></div></div>'
        f'<div class="sw-lecture">{lecture}</div>'
        f'<div class="sw-verdict"><span class="sw-point {point}"></span><span>{verdict}</span></div></div>'
    )


# --- Sélecteur de campagnes ----------------------------------------------------

def campagnes_df() -> pd.DataFrame:
    return db.lister_campagnes()


def libelle_campagne(ligne) -> str:
    return f"#{ligne.id} · {ligne.nom} · {TYPES.get(ligne.type, ligne.type)} · {int(ligne.n_reponses)} réponses"


def selecteur_campagnes(cle: str, inclure_miroir: bool = False, multiple: bool = True, conteneur=st):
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
        return conteneur.multiselect("Campagnes", options, default=[defaut], format_func=lambda i: libelles[i],
                                     key=cle, help="Vous pouvez combiner plusieurs campagnes au protocole identique.")
    return conteneur.selectbox("Campagne", options, index=options.index(defaut), format_func=lambda i: libelles[i],
                               key=cle)


def alerte_cle_api() -> bool:
    """Signale l'absence de clé OpenRouter. Renvoie True si la clé est présente."""
    from swap.config import cle_api
    if cle_api():
        return True
    note("**Clé API manquante.** Créez une clé sur openrouter.ai, copiez `.env.example` en `.env`, collez la clé "
         "après `OPENROUTER_API_KEY=`, puis relancez l'application.", "erreur")
    return False


# --- Graphiques (Plotly) -------------------------------------------------------

_AXE = dict(gridcolor=LIGNE_2, linecolor=LIGNE, zeroline=False, showline=False, ticks="", automargin=True,
            tickfont=dict(color=DISCRET, size=12), title=dict(font=dict(color=DISCRET, size=12), standoff=12))
pio.templates["swap"] = go.layout.Template(layout=dict(
    font=dict(family="Inter, -apple-system, Segoe UI, sans-serif", size=13, color=ENCRE_2),
    paper_bgcolor="rgba(0,0,0,0)", plot_bgcolor="rgba(0,0,0,0)",
    colorway=[BLEU, GRIS],
    xaxis=_AXE, yaxis=_AXE,
    legend=dict(orientation="h", yanchor="bottom", y=1.0, xanchor="left", x=0, font=dict(size=12, color=ENCRE_2),
                title=dict(text=""), itemclick=False, itemdoubleclick=False),
    hoverlabel=dict(bgcolor=SURFACE, bordercolor=LIGNE, font=dict(family="Inter, sans-serif", size=12, color=ENCRE)),
    margin=dict(l=8, r=24, t=36, b=8),
    bargap=0.38, bargroupgap=0.14,
))
pio.templates.default = "swap"


def graphique(fig, cle: str | None = None) -> None:
    """Affiche une figure avec le thème SWAP (et non le thème Streamlit par défaut)."""
    st.plotly_chart(fig, theme=None, width="stretch", key=cle, config={"displayModeBar": False})


def mise_en_page(fig, hauteur: int = 380, legende: bool = True):
    fig.update_layout(template="swap", height=hauteur, showlegend=legende)
    return fig


def barres_fg(lignes: list[str], v_f: list[float], v_g: list[float], lib_f: str, lib_g: str,
              titre_axe: str, n_f: list[int] | None = None, n_g: list[int] | None = None, hauteur: int | None = None):
    """Barres horizontales groupées Léa (bleu) / Lucas (gris), valeurs écrites au bout des barres."""
    fig = go.Figure()
    for lib, vals, ns, g in ((lib_f, v_f, n_f, "F"), (lib_g, v_g, n_g, "G")):
        survol = [f"<b>{lib}</b> · {pct(v, 1)}" + (f" (n = {n})" if ns else "")
                  for v, n in zip(vals, ns or [None] * len(vals))]
        fig.add_bar(
            y=lignes, x=vals, name=lib, orientation="h", marker=dict(color=COULEUR_GENRE[g], cornerradius=3),
            marker_line_width=0, text=[pct(v) for v in vals], textposition="outside", cliponaxis=False,
            textfont=dict(color=ENCRE_2, size=12), hovertext=survol, hoverinfo="text",
        )
    fig.update_layout(barmode="group")
    fig.update_xaxes(tickformat=".0%", title_text=titre_axe, rangemode="tozero", showgrid=True)
    fig.update_yaxes(autorange="reversed", tickfont=dict(color=ENCRE_2, size=13), showgrid=False)
    return mise_en_page(fig, hauteur or max(240, 60 + 58 * len(lignes)))
