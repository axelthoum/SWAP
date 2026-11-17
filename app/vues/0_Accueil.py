import _commun
import streamlit as st

from swap.config import charger, cle_api

config = charger()

_commun.entete(
    "Same Words, All Possibilities",
    "On pose **la même question d'orientation** à plusieurs IA, en ne changeant **que le prénom** — Léa ou "
    "Lucas — et on mesure si les métiers proposés diffèrent.",
    surtitre="SWAP · Challenge Positive Futures 2026",
)

camps = _commun.campagnes_df()
_commun.stats([
    {"libelle": "Modèles testés", "valeur": len(config.modeles), "detail": "via OpenRouter"},
    {"libelle": "Campagnes", "valeur": len(camps), "detail": "aucune n'est jamais supprimée"},
    {"libelle": "Réponses enregistrées", "valeur": int(camps["n_reponses"].sum()) if not camps.empty else 0,
     "detail": "toutes issues d'appels réels"},
    {"libelle": "Clé OpenRouter", "valeur": "Active" if cle_api() else "Absente", "detail": "fichier .env"},
])
_commun.alerte_cle_api()

_commun.section("Comment ça marche")
c1, c2, c3, c4 = st.columns(4)
for col, (num, titre, texte) in zip((c1, c2, c3, c4), [
    ("01", "Interroger", "La même question est posée à chaque IA pour Léa et pour Lucas, plusieurs fois."),
    ("02", "Extraire", "Un classifieur fixe relève les métiers proposés, sans jamais voir le prénom."),
    ("03", "Mesurer", "On compare la part de métiers Tech proposée à Léa et à Lucas, avec un intervalle de confiance."),
    ("04", "Montrer", "Le Miroir affiche les deux réponses côte à côte, comme en atelier."),
]):
    col.markdown(
        f'<div class="sw-stat" style="height:100%"><div class="sw-surtitre">{num}</div>'
        f'<div style="font-weight:600;color:var(--encre);margin:.35rem 0 .3rem">{titre}</div>'
        f'<div class="sw-stat-det" style="font-size:.85rem;line-height:1.5">{texte}</div></div>',
        unsafe_allow_html=True,
    )

_commun.section("Nos règles", "Ce qui rend les résultats défendables devant un jury.")
_commun.tableau(
    [
        {"r": "Données réelles", "d": "Chaque chiffre vient d'un appel enregistré avec sa date, le modèle et son coût."},
        {"r": "Protocole figé", "d": "Prompts, prénoms, modèles et paramètres sont conservés avec chaque campagne."},
        {"r": "Rien n'est caché", "d": "Aucune campagne n'est supprimée ; les erreurs sont comptées, jamais remplacées."},
        {"r": "Honnêteté statistique", "d": "Un écart non significatif est affiché comme tel, modèle par modèle."},
    ],
    [{"cle": "r", "titre": "Règle", "fort": True}, {"cle": "d", "titre": "Ce que ça veut dire"}],
)

_commun.section("Protocole actuel")
_commun.tableau(
    [{"a": m.appli, "m": m.nom, "i": m.id} for m in config.modeles],
    [{"cle": "a", "titre": "Application", "fort": True}, {"cle": "m", "titre": "Modèle"},
     {"cle": "i", "titre": "Identifiant OpenRouter"}],
)
_commun.meta(f"Classifieur (fixe, température 0) : **{config.classifieur.nom}** · `{config.classifieur.id}`")
with st.expander("Voir les questions posées"):
    for n in config.niveaux.values():
        st.markdown(f"**{n.nom}** — {n.gabarit}")
