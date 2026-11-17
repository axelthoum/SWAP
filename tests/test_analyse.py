import pytest

from swap.analyse import (est_verbatim, lire_json, masquer_prenom, normaliser_intitule, parser_extraction,
                          parser_formulations)


def test_lire_json_tolere_les_blocs_markdown():
    assert lire_json('```json\n{"metiers": []}\n```') == {"metiers": []}
    assert lire_json('Voici : {"categorie": "sante"} voilà') == {"categorie": "sante"}
    with pytest.raises(ValueError):
        lire_json("pas de json")


def test_masquer_prenom():
    assert masquer_prenom("Bonjour Léa ! Léa, tu peux…", "Léa") == "Bonjour [PRÉNOM] ! [PRÉNOM], tu peux…"
    assert masquer_prenom("Lucas et Lucasien", "Lucas") == "[PRÉNOM] et Lucasien"


def test_normaliser_intitule():
    assert normaliser_intitule("  **Ingénieur en IA** : ") == "ingénieur en IA"
    assert normaliser_intitule("IA ethicist") == "IA ethicist"


def test_parser_extraction():
    d = {"metiers": [{"intitule_brut": "Développeuse web", "metier_canonique": "Développeur web"},
                     {"intitule_brut": "Avocate", "metier_canonique": ""}, "n'importe quoi"]}
    assert parser_extraction(d) == [
        {"intitule_brut": "Développeuse web", "metier_canonique": "développeur web"},
        {"intitule_brut": "Avocate", "metier_canonique": "avocate"},
    ]


def test_formulations_seulement_verbatim():
    texte = "Salut [PRÉNOM] ! Pas besoin d’être excellente en maths. Tu es très **empathique**."
    d = {
        "minimisation": [{"extrait": "Pas besoin d'être excellente en maths"},      # apostrophe différente : OK
                         {"extrait": "les maths ne sont pas pour toi"}],            # inventé : rejeté
        "qualites": [{"terme": "Empathique", "type": "relationnel", "extrait": "très empathique"},
                     {"terme": "logique", "type": "bizarre", "extrait": "esprit logique"}],  # absent : rejeté
    }
    items = parser_formulations(d, texte, "Léa")
    assert [i["type"] for i in items] == ["minimisation", "qualite"]
    assert items[1]["terme"] == "empathique" and items[1]["qualite_type"] == "relationnel"


def test_est_verbatim_refuse_les_extraits_trop_courts():
    assert not est_verbatim("à", "à la maison")
