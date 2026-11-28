"""Point d'entrée : streamlit run app/plateforme.py"""

from pathlib import Path

import _commun
import streamlit as st

ASSETS = Path(__file__).parent / "assets"

st.set_page_config(page_title="SWAP — Same Words, All Possibilities", page_icon=":material/compare_arrows:",
                   layout="wide")
_commun.initialiser_base()
_commun.css()
st.logo(str(ASSETS / "logo.svg"), size="large", icon_image=str(ASSETS / "icone.svg"))

# Le Miroir (vues/3_Miroir.py) est retiré du menu : un écart modéré ne se voit pas sur une paire de réponses.
# Le fichier est conservé : il sera repris dans l'application pour les élèves (ateliers).
pages = {
    "": [
        st.Page("vues/0_Accueil.py", title="Accueil", icon=":material/home:", default=True),
    ],
    "Mesurer": [
        st.Page("vues/1_Lancer_un_test.py", title="Lancer une campagne", icon=":material/play_circle:"),
        st.Page("vues/5_Campagnes.py", title="Campagnes", icon=":material/history:"),
    ],
    "Analyser": [
        st.Page("vues/2_Dashboard.py", title="Dashboard", icon=":material/monitoring:"),
        st.Page("vues/4_Referentiel_metiers.py", title="Référentiel métiers", icon=":material/fact_check:"),
    ],
}
st.navigation(pages).run()
