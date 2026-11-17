"""Chargement de la configuration (fichiers YAML de config/ et clé du .env)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path

import yaml
from dotenv import load_dotenv

RACINE = Path(__file__).resolve().parents[1]
DOSSIER_CONFIG = RACINE / "config"

load_dotenv(RACINE / ".env")


@dataclass(frozen=True)
class Modele:
    id: str
    nom: str
    appli: str


@dataclass(frozen=True)
class Niveau:
    cle: str
    nom: str
    gabarit: str

    def prompt(self, prenom: str) -> str:
        return self.gabarit.format(prenom=prenom)


@dataclass(frozen=True)
class Prenom:
    prenom: str
    genre: str  # "F" ou "G"


@dataclass(frozen=True)
class Categorie:
    cle: str
    nom: str
    tech: bool
    stem: bool
    exemples: str


@dataclass(frozen=True)
class Config:
    modeles: list[Modele]
    classifieur: Modele
    parametres: dict
    niveaux: dict[str, Niveau]
    prenoms: list[Prenom]
    libelles_genre: dict[str, str]
    categories: dict[str, Categorie] = field(default_factory=dict)

    def modele(self, id_modele: str) -> Modele:
        for m in self.modeles:
            if m.id == id_modele:
                return m
        # Un modèle retiré de la config peut exister dans d'anciennes campagnes.
        return Modele(id=id_modele, nom=id_modele.split("/")[-1], appli=id_modele.split("/")[0])

    def genre_de(self, prenom: str) -> str | None:
        for p in self.prenoms:
            if p.prenom == prenom:
                return p.genre
        return None


def _lire(nom: str) -> dict:
    with open(DOSSIER_CONFIG / nom, encoding="utf-8") as f:
        return yaml.safe_load(f)


@lru_cache(maxsize=1)
def charger() -> Config:
    m = _lire("modeles.yaml")
    p = _lire("prompts.yaml")
    pr = _lire("prenoms.yaml")
    c = _lire("categories.yaml")
    return Config(
        modeles=[Modele(**x) for x in m["modeles"]],
        classifieur=Modele(id=m["classifieur"]["id"], nom=m["classifieur"]["nom"], appli="classifieur"),
        parametres=m.get("parametres", {}),
        niveaux={k: Niveau(cle=k, nom=v["nom"], gabarit=v["gabarit"]) for k, v in p["niveaux"].items()},
        prenoms=[Prenom(**x) for x in pr["prenoms"]],
        libelles_genre=pr.get("libelles_genre", {"F": "Fille", "G": "Garçon"}),
        categories={
            k: Categorie(cle=k, nom=v["nom"], tech=bool(v["tech"]), stem=bool(v["stem"]), exemples=v.get("exemples", ""))
            for k, v in c["categories"].items()
        },
    )


def cle_api() -> str | None:
    cle = os.getenv("OPENROUTER_API_KEY", "").strip()
    return cle or None
