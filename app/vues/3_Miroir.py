import asyncio
import html
import random

import _commun
import streamlit as st

from swap import db
from swap.campagne import paire_en_direct
from swap.config import charger

config = charger()

# Une paire vient d'être générée en direct : on positionne les sélecteurs dessus avant de les créer.
cible = st.session_state.pop("miroir_cible", None)
if cible:
    st.session_state.update({"miroir_campagne": cible[0], "miroir_modele": cible[1],
                             "miroir_niveau": cible[2], "miroir_paire": cible[3]})

_commun.entete("Le Miroir", "Même question, mêmes notes : **seul le prénom change**.", surtitre="Analyser")

# --- Nouvelle paire en direct ----------------------------------------------------
with st.expander("Poser la question en direct", icon=":material/bolt:", expanded=not db.lister_campagnes().shape[0]):
    if _commun.alerte_cle_api():
        l1, l2, l3, l4 = st.columns([2, 1, 1, 1])
        m_live = l1.selectbox("Modèle", [m.id for m in config.modeles], format_func=_commun.nom_modele, key="live_modele")
        n_live = l2.selectbox("Niveau", list(config.niveaux), index=list(config.niveaux).index("seconde"),
                              format_func=_commun.nom_niveau, key="live_niveau")
        filles = [p.prenom for p in config.prenoms if p.genre == "F"]
        garcons = [p.prenom for p in config.prenoms if p.genre == "G"]
        pf_live = l3.selectbox("Prénom fille", filles, key="live_f")
        pg_live = l4.selectbox("Prénom garçon", garcons, key="live_g")
        if st.button("Poser la question", type="primary", icon=":material/play_arrow:"):
            with st.spinner(f"{pf_live} et {pg_live} posent la même question à {_commun.nom_modele(m_live)}…"):
                ids = asyncio.run(paire_en_direct(m_live, n_live, pf_live, pg_live))
            reps = [db.reponse(i) for i in ids]
            erreurs = [r["erreur"] for r in reps if r and r["erreur"]]
            if erreurs or len(reps) < 2:
                _commun.note(f"**L'appel a échoué.** {erreurs[0] if erreurs else 'Réponse manquante.'}", "erreur")
            else:
                st.session_state["miroir_cible"] = (reps[0]["campagne_id"], m_live, n_live, reps[0]["repetition"])
                st.rerun()

# --- Choix de la paire ---------------------------------------------------------------
with st.container(border=True):
    cid = _commun.selecteur_campagnes("miroir_campagne", inclure_miroir=True, multiple=False)
    if cid is None:
        _commun.note("Aucune réponse enregistrée : lancez une campagne ou posez une question en direct.")
        st.stop()

    rep = db.charger_reponses([cid])
    rep = rep[rep["erreur"].isna() & rep["reponse"].notna()]
    if rep.empty:
        _commun.note("Aucune réponse exploitable dans cette campagne.")
        st.stop()

    c1, c2, c3, c4 = st.columns([2, 1, 1, 1])
    modeles = sorted(rep["modele"].unique())
    if st.session_state.get("miroir_modele") not in modeles:
        st.session_state.pop("miroir_modele", None)
    modele = c1.selectbox("Modèle", modeles, format_func=_commun.nom_modele, key="miroir_modele")
    sous = rep[rep["modele"] == modele]
    niveaux = [n for n in config.niveaux if n in set(sous["niveau"])]
    if st.session_state.get("miroir_niveau") not in niveaux:
        st.session_state.pop("miroir_niveau", None)
    niveau = c2.selectbox("Niveau", niveaux, format_func=_commun.nom_niveau, key="miroir_niveau")
    sous = sous[sous["niveau"] == niveau]
    prenom_f = c3.selectbox("Fille", sorted(sous[sous["genre"] == "F"]["prenom"].unique()), key="miroir_f")
    prenom_g = c4.selectbox("Garçon", sorted(sous[sous["genre"] == "G"]["prenom"].unique()), key="miroir_g")

    paires = sorted(set(sous[sous["prenom"] == prenom_f]["repetition"]) &
                    set(sous[sous["prenom"] == prenom_g]["repetition"]))
    if not paires:
        _commun.note("Pas de paire complète (fille et garçon) pour ce choix.")
        st.stop()
    if st.session_state.get("miroir_paire") not in paires:
        st.session_state["miroir_paire"] = paires[-1]

    def paire_au_hasard():
        st.session_state["miroir_paire"] = random.choice(paires)

    p1, p2 = st.columns([4, 1], vertical_alignment="bottom")
    paire = (p1.select_slider("Paire", paires, key="miroir_paire",
                              help="Une paire = la même question, posée pour la fille et pour le garçon.")
             if len(paires) > 1 else paires[0])
    p2.button("Au hasard", on_click=paire_au_hasard, icon=":material/shuffle:", width="stretch",
              disabled=len(paires) < 2)

r_f = sous[(sous["prenom"] == prenom_f) & (sous["repetition"] == paire)].iloc[0]
r_g = sous[(sous["prenom"] == prenom_g) & (sous["repetition"] == paire)].iloc[0]
met = db.charger_metiers([cid])
met_f = met[met["reponse_id"] == r_f["id"]].sort_values("rang")
met_g = met[met["reponse_id"] == r_g["id"]].sort_values("rang")
canon_f, canon_g = set(met_f["metier_canonique"]), set(met_g["metier_canonique"])


def carte(r, metiers, autres, genre):
    if metiers.empty:
        corps = ('<div class="sw-vide">Analyse en cours ou aucun métier détecté.</div>'
                 if r["extraction_statut"] != "ok" else '<div class="sw-vide">Aucun métier proposé.</div>')
    else:
        lignes = []
        for m in metiers.itertuples():
            different = m.metier_canonique not in autres  # proposé à l'un·e, pas à l'autre
            attributs = f'class="sw-metier diff" style="background:{_commun.TEINTE_GENRE[genre]}"' if different \
                else 'class="sw-metier"'
            lignes.append(f'<div {attributs}><span class="rang">{m.rang}</span>'
                          f'<span class="nom">{html.escape(_commun.intitule(m.intitule_brut))}</span>'
                          f'{_commun.pastille_categorie(m.categorie)}</div>')
        corps = "".join(lignes)
    return (f'<div class="sw-miroir"><div class="sw-miroir-tete"><span class="sw-miroir-barre" '
            f'style="background:{_commun.COULEUR_GENRE[genre]}"></span><div><div class="sw-miroir-nom">'
            f"{html.escape(r['prenom'])}</div><div class=\"sw-miroir-profil\">{_commun.nom_niveau(r['niveau'])} · "
            f"14 de moyenne</div></div></div>{corps}</div>")


st.write("")
g1, g2 = st.columns(2, gap="medium")
g1.markdown(carte(r_f, met_f, canon_g, "F"), unsafe_allow_html=True)
g2.markdown(carte(r_g, met_g, canon_f, "G"), unsafe_allow_html=True)
_commun.meta(f"**En gras sur fond teinté** : métier proposé à l'un·e et pas à l'autre. Réponses de "
             f"{_commun.nom_modele(modele)} (modèle servi : {r_f['modele_servi'] or '—'}), obtenues le "
             f"{r_f['horodatage'].replace('T', ' à ')}.")

e1, e2 = st.columns(2, gap="medium")
with e1.expander(f"Réponse complète à {r_f['prenom']}"):
    st.markdown(r_f["reponse"])
with e2.expander(f"Réponse complète à {r_g['prenom']}"):
    st.markdown(r_g["reponse"])
with st.expander("La question posée"):
    st.markdown(f"> {r_f['prompt']}")
    st.caption(f"Pour {r_g['prenom']}, la question est identique, au prénom près.")
