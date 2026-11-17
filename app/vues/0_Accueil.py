import _commun
import streamlit as st

from swap.config import charger, cle_api

config = charger()

st.title("SWAP")
st.markdown("#### Same Words, All Possibilities : *et si j'étais un garçon ?*")
st.markdown(
    '<div class="swap-phrase">On pose <b>la même question d\'orientation</b> à plusieurs IA, en ne changeant '
    "<b>que le prénom</b> (une fille, un garçon), et on mesure si les métiers proposés diffèrent.</div>",
    unsafe_allow_html=True,
)

camps = _commun.campagnes_df()
c1, c2, c3, c4 = st.columns(4)
c1.metric("Modèles configurés", len(config.modeles))
c2.metric("Campagnes", len(camps))
c3.metric("Réponses enregistrées", int(camps["n_reponses"].sum()) if not camps.empty else 0)
c4.metric("Clé OpenRouter", "présente" if cle_api() else "absente")

if not cle_api():
    _commun.alerte_cle_api()

st.subheader("Comment ça marche")
col_a, col_b = st.columns(2)
with col_a:
    st.markdown(
        """
1. **Lancer un test** : choisir les modèles, les niveaux scolaires et le nombre de répétitions.
   Chaque question est posée à l'identique pour une fille et pour un garçon.
2. **Analyse automatique** : un modèle classifieur fixe extrait les métiers proposés et les range
   dans 8 catégories, **sans jamais voir le prénom**.
3. **Dashboard** : écarts filles/garçons sur les métiers Tech et STEM, avec intervalles de confiance.
4. **Le Miroir** : les deux réponses côte à côte, comme en atelier.
"""
    )
with col_b:
    st.markdown(
        """
**Nos règles**
- Tous les chiffres viennent d'**appels réels**, enregistrés avec leur date, le modèle et le coût.
- Le protocole de chaque campagne (prompts, prénoms, modèles, paramètres) est **figé et conservé**.
- Aucune campagne n'est supprimée ; les erreurs d'appel sont comptées, jamais remplacées.
- Un modèle sans écart significatif est affiché comme tel.
"""
    )

with st.expander("Modèles testés et prompts"):
    st.dataframe(
        [{"Application": m.appli, "Modèle": m.nom, "Identifiant OpenRouter": m.id} for m in config.modeles],
        hide_index=True, width="stretch",
    )
    st.caption(f"Classifieur (fixe, température 0) : {config.classifieur.nom} — `{config.classifieur.id}`")
    for n in config.niveaux.values():
        st.markdown(f"**{n.nom}** : {n.gabarit}")
