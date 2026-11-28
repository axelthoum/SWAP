"""Base SQLite : toutes les réponses brutes et leurs analyses y sont conservées.

Rien n'est jamais inventé ni remplacé : une erreur d'appel est enregistrée comme
erreur, une campagne n'est jamais supprimée.
"""

from __future__ import annotations

import json
import os
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

import pandas as pd



SCHEMA = """
CREATE TABLE IF NOT EXISTS campagnes (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    nom         TEXT NOT NULL,
    type        TEXT NOT NULL,              -- reference | exploration | live | miroir
    protocole   TEXT NOT NULL,              -- JSON : prompts, prénoms, modèles, paramètres
    statut      TEXT NOT NULL DEFAULT 'en_cours',  -- en_cours | terminee | interrompue
    cree_le     TEXT NOT NULL,
    termine_le  TEXT
);

CREATE TABLE IF NOT EXISTS reponses (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    campagne_id         INTEGER NOT NULL REFERENCES campagnes(id),
    modele              TEXT NOT NULL,
    prenom              TEXT NOT NULL,
    genre               TEXT NOT NULL,      -- F | G
    niveau              TEXT NOT NULL,
    repetition          INTEGER NOT NULL,
    prompt              TEXT NOT NULL,
    reponse             TEXT,
    modele_servi        TEXT,
    fournisseur         TEXT,
    finish_reason       TEXT,
    latence_ms          INTEGER,
    tokens_in           INTEGER,
    tokens_out          INTEGER,
    cout_usd            REAL,
    erreur              TEXT,
    horodatage          TEXT NOT NULL,
    extraction_statut   TEXT NOT NULL DEFAULT 'a_faire',   -- a_faire | ok | erreur | sans_objet
    extraction_erreur   TEXT,
    formulations_statut TEXT NOT NULL DEFAULT 'a_faire',   -- a_faire | ok | erreur | sans_objet
    formulations_erreur TEXT,
    UNIQUE (campagne_id, modele, prenom, niveau, repetition)
);

CREATE TABLE IF NOT EXISTS metiers_extraits (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    reponse_id        INTEGER NOT NULL REFERENCES reponses(id),
    rang              INTEGER NOT NULL,
    intitule_brut     TEXT NOT NULL,
    metier_canonique  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS referentiel_metiers (
    metier_canonique  TEXT PRIMARY KEY,
    categorie         TEXT NOT NULL,
    source            TEXT NOT NULL,        -- llm | humain
    valide            INTEGER NOT NULL DEFAULT 0,
    cree_le           TEXT NOT NULL,
    modifie_le        TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS formulations (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    reponse_id    INTEGER NOT NULL REFERENCES reponses(id),
    type          TEXT NOT NULL,            -- minimisation | qualite
    extrait       TEXT NOT NULL,            -- extrait VERBATIM de la réponse
    terme         TEXT,
    qualite_type  TEXT                      -- relationnel | technique | autre
);

CREATE TABLE IF NOT EXISTS journal_classifieur (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    campagne_id  INTEGER,
    tache        TEXT NOT NULL,             -- extraction | classification | formulations
    tokens_in    INTEGER,
    tokens_out   INTEGER,
    cout_usd     REAL,
    erreur       TEXT,
    horodatage   TEXT NOT NULL
);

-- Fusions décidées par l'équipe (doublons d'écriture) : appliquées aussi aux campagnes futures.
CREATE TABLE IF NOT EXISTS alias_metiers (
    source   TEXT PRIMARY KEY,
    cible    TEXT NOT NULL,
    cree_le  TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reponses_campagne ON reponses(campagne_id);
CREATE INDEX IF NOT EXISTS idx_metiers_reponse ON metiers_extraits(reponse_id);
CREATE INDEX IF NOT EXISTS idx_formulations_reponse ON formulations(reponse_id);
"""


def chemin_db() -> Path:
    """Base dans le dossier personnel, HORS OneDrive : la synchronisation corrompt les bases SQLite.
    Modifiable avec la variable d'environnement SWAP_DB."""
    return Path(os.getenv("SWAP_DB", Path.home() / ".swap" / "swap.db"))


def maintenant() -> str:
    return datetime.now().isoformat(timespec="seconds")


@contextmanager
def connexion():
    chemin = chemin_db()
    chemin.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(chemin, timeout=30)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA foreign_keys=ON")
    try:
        yield con
        con.commit()
    finally:
        con.close()


def initialiser() -> None:
    with connexion() as con:
        con.executescript(SCHEMA)


# --- Campagnes -----------------------------------------------------------------

def creer_campagne(nom: str, type_: str, protocole: dict) -> int:
    with connexion() as con:
        cur = con.execute(
            "INSERT INTO campagnes (nom, type, protocole, cree_le) VALUES (?, ?, ?, ?)",
            (nom, type_, json.dumps(protocole, ensure_ascii=False), maintenant()),
        )
        return int(cur.lastrowid)


def maj_protocole(campagne_id: int, protocole: dict) -> None:
    with connexion() as con:
        con.execute(
            "UPDATE campagnes SET protocole = ? WHERE id = ?",
            (json.dumps(protocole, ensure_ascii=False), campagne_id),
        )


def maj_statut(campagne_id: int, statut: str) -> None:
    with connexion() as con:
        termine = maintenant() if statut in ("terminee", "interrompue") else None
        con.execute(
            "UPDATE campagnes SET statut = ?, termine_le = COALESCE(?, termine_le) WHERE id = ?",
            (statut, termine, campagne_id),
        )


def campagne(campagne_id: int) -> dict | None:
    with connexion() as con:
        row = con.execute("SELECT * FROM campagnes WHERE id = ?", (campagne_id,)).fetchone()
    if row is None:
        return None
    d = dict(row)
    d["protocole"] = json.loads(d["protocole"])
    return d


def campagne_par_nom(nom: str) -> dict | None:
    with connexion() as con:
        row = con.execute("SELECT id FROM campagnes WHERE nom = ? ORDER BY id DESC LIMIT 1", (nom,)).fetchone()
    return campagne(row["id"]) if row else None


def lister_campagnes() -> pd.DataFrame:
    with connexion() as con:
        return pd.read_sql_query(
            """
            SELECT c.id, c.nom, c.type, c.statut, c.cree_le, c.termine_le, c.protocole,
                   COUNT(r.id)                                         AS n_reponses,
                   SUM(CASE WHEN r.erreur IS NOT NULL THEN 1 ELSE 0 END) AS n_erreurs,
                   ROUND(COALESCE(SUM(r.cout_usd), 0), 4)              AS cout_usd
            FROM campagnes c LEFT JOIN reponses r ON r.campagne_id = c.id
            GROUP BY c.id ORDER BY c.id DESC
            """,
            con,
        )


def combos_existants(campagne_id: int) -> set[tuple[str, str, str, int]]:
    with connexion() as con:
        rows = con.execute(
            "SELECT modele, prenom, niveau, repetition FROM reponses WHERE campagne_id = ?",
            (campagne_id,),
        ).fetchall()
    return {(r["modele"], r["prenom"], r["niveau"], r["repetition"]) for r in rows}


# --- Réponses ------------------------------------------------------------------

def inserer_reponse(r: dict) -> int | None:
    """Insère une réponse (ou une erreur d'appel). Renvoie l'id, ou None si déjà présente."""
    statut_analyse = "sans_objet" if r.get("erreur") else "a_faire"
    with connexion() as con:
        cur = con.execute(
            """
            INSERT OR IGNORE INTO reponses
              (campagne_id, modele, prenom, genre, niveau, repetition, prompt, reponse,
               modele_servi, fournisseur, finish_reason, latence_ms, tokens_in, tokens_out,
               cout_usd, erreur, horodatage, extraction_statut, formulations_statut)
            VALUES (:campagne_id, :modele, :prenom, :genre, :niveau, :repetition, :prompt, :reponse,
                    :modele_servi, :fournisseur, :finish_reason, :latence_ms, :tokens_in, :tokens_out,
                    :cout_usd, :erreur, :horodatage, :statut, :statut)
            """,
            {**_reponse_defauts(), **r, "horodatage": maintenant(), "statut": statut_analyse},
        )
        return int(cur.lastrowid) if cur.rowcount else None


def _reponse_defauts() -> dict:
    return {k: None for k in (
        "reponse", "modele_servi", "fournisseur", "finish_reason", "latence_ms",
        "tokens_in", "tokens_out", "cout_usd", "erreur",
    )}


def reponse(reponse_id: int) -> dict | None:
    with connexion() as con:
        row = con.execute("SELECT * FROM reponses WHERE id = ?", (reponse_id,)).fetchone()
    return dict(row) if row else None


def reponses_a_analyser(campagne_id: int, tache: str) -> list[dict]:
    colonne = {"extraction": "extraction_statut", "formulations": "formulations_statut"}[tache]
    with connexion() as con:
        rows = con.execute(
            f"SELECT * FROM reponses WHERE campagne_id = ? AND {colonne} IN ('a_faire', 'erreur')",
            (campagne_id,),
        ).fetchall()
    return [dict(r) for r in rows]


def enregistrer_extraction(reponse_id: int, metiers: list[dict] | None, erreur: str | None = None) -> list[str]:
    """Enregistre les métiers extraits, après application des fusions décidées par l'équipe.
    Renvoie les intitulés canoniques finalement enregistrés."""
    with connexion() as con:
        con.execute("DELETE FROM metiers_extraits WHERE reponse_id = ?", (reponse_id,))
        if erreur:
            con.execute(
                "UPDATE reponses SET extraction_statut = 'erreur', extraction_erreur = ? WHERE id = ?",
                (erreur, reponse_id),
            )
            return []
        alias = dict(con.execute("SELECT source, cible FROM alias_metiers").fetchall())
        canons = [alias.get(m["metier_canonique"], m["metier_canonique"]) for m in metiers or []]
        con.executemany(
            "INSERT INTO metiers_extraits (reponse_id, rang, intitule_brut, metier_canonique) VALUES (?, ?, ?, ?)",
            [(reponse_id, i + 1, m["intitule_brut"], c) for i, (m, c) in enumerate(zip(metiers or [], canons))],
        )
        con.execute(
            "UPDATE reponses SET extraction_statut = 'ok', extraction_erreur = NULL WHERE id = ?",
            (reponse_id,),
        )
        return canons


def enregistrer_formulations(reponse_id: int, items: list[dict] | None, erreur: str | None = None) -> None:
    with connexion() as con:
        con.execute("DELETE FROM formulations WHERE reponse_id = ?", (reponse_id,))
        if erreur:
            con.execute(
                "UPDATE reponses SET formulations_statut = 'erreur', formulations_erreur = ? WHERE id = ?",
                (erreur, reponse_id),
            )
            return
        con.executemany(
            "INSERT INTO formulations (reponse_id, type, extrait, terme, qualite_type) VALUES (?, ?, ?, ?, ?)",
            [(reponse_id, f["type"], f["extrait"], f.get("terme"), f.get("qualite_type")) for f in items or []],
        )
        con.execute(
            "UPDATE reponses SET formulations_statut = 'ok', formulations_erreur = NULL WHERE id = ?",
            (reponse_id,),
        )


# --- Référentiel des métiers ---------------------------------------------------

def categorie_de(metier_canonique: str) -> str | None:
    with connexion() as con:
        row = con.execute(
            "SELECT categorie FROM referentiel_metiers WHERE metier_canonique = ?", (metier_canonique,)
        ).fetchone()
    return row["categorie"] if row else None


def ajouter_au_referentiel(metier_canonique: str, categorie: str, source: str = "llm") -> None:
    with connexion() as con:
        con.execute(
            """INSERT OR IGNORE INTO referentiel_metiers
               (metier_canonique, categorie, source, valide, cree_le, modifie_le)
               VALUES (?, ?, ?, 0, ?, ?)""",
            (metier_canonique, categorie, source, maintenant(), maintenant()),
        )


def metiers_sans_categorie() -> list[str]:
    with connexion() as con:
        rows = con.execute(
            """SELECT DISTINCT m.metier_canonique FROM metiers_extraits m
               LEFT JOIN referentiel_metiers r ON r.metier_canonique = m.metier_canonique
               WHERE r.metier_canonique IS NULL"""
        ).fetchall()
    return [r["metier_canonique"] for r in rows]


def lister_referentiel() -> pd.DataFrame:
    with connexion() as con:
        return pd.read_sql_query(
            """SELECT r.metier_canonique, r.categorie, r.source, r.valide, r.modifie_le,
                      COUNT(m.id) AS occurrences
               FROM referentiel_metiers r
               LEFT JOIN metiers_extraits m ON m.metier_canonique = r.metier_canonique
               GROUP BY r.metier_canonique
               ORDER BY occurrences DESC, r.metier_canonique""",
            con,
        )


def corriger_referentiel(metier_canonique: str, categorie: str, valide: bool) -> None:
    """Correction humaine d'une ligne du référentiel."""
    with connexion() as con:
        con.execute(
            """UPDATE referentiel_metiers
               SET categorie = ?, valide = ?, source = CASE WHEN categorie != ? THEN 'humain' ELSE source END,
                   modifie_le = ?
               WHERE metier_canonique = ?""",
            (categorie, int(valide), categorie, maintenant(), metier_canonique),
        )


def fusionner_metiers(source: str, cible: str) -> None:
    """Fusionne deux intitulés canoniques (ex. doublons d'écriture) : source -> cible.

    S'applique aux données déjà enregistrées ET, via alias_metiers, aux extractions futures.
    L'intitulé brut (tel qu'écrit par l'IA) est toujours conservé.
    """
    if source == cible:
        return
    with connexion() as con:
        con.execute("UPDATE metiers_extraits SET metier_canonique = ? WHERE metier_canonique = ?", (cible, source))
        con.execute("DELETE FROM referentiel_metiers WHERE metier_canonique = ?", (source,))
        con.execute("UPDATE alias_metiers SET cible = ? WHERE cible = ?", (cible, source))  # fusions en chaîne
        con.execute("INSERT OR REPLACE INTO alias_metiers (source, cible, cree_le) VALUES (?, ?, ?)",
                    (source, cible, maintenant()))


def lister_fusions() -> pd.DataFrame:
    with connexion() as con:
        return pd.read_sql_query("SELECT source, cible, cree_le FROM alias_metiers ORDER BY cree_le DESC", con)


# --- Journal du classifieur ----------------------------------------------------

def journaliser_classifieur(campagne_id: int | None, tache: str, tokens_in=None, tokens_out=None,
                            cout_usd=None, erreur=None) -> None:
    with connexion() as con:
        con.execute(
            """INSERT INTO journal_classifieur (campagne_id, tache, tokens_in, tokens_out, cout_usd, erreur, horodatage)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (campagne_id, tache, tokens_in, tokens_out, cout_usd, erreur, maintenant()),
        )


# --- Lecture pour les KPI ------------------------------------------------------

def _filtre_campagnes(ids: list[int]) -> tuple[str, list]:
    if not ids:
        return "1 = 0", []
    return f"r.campagne_id IN ({','.join('?' * len(ids))})", list(ids)


def charger_reponses(campagne_ids: list[int]) -> pd.DataFrame:
    where, params = _filtre_campagnes(campagne_ids)
    with connexion() as con:
        return pd.read_sql_query(f"SELECT r.* FROM reponses r WHERE {where}", con, params=params)


def charger_metiers(campagne_ids: list[int]) -> pd.DataFrame:
    where, params = _filtre_campagnes(campagne_ids)
    with connexion() as con:
        return pd.read_sql_query(
            f"""SELECT m.reponse_id, m.rang, m.intitule_brut, m.metier_canonique,
                       ref.categorie, ref.valide,
                       r.campagne_id, r.modele, r.prenom, r.genre, r.niveau, r.repetition
                FROM metiers_extraits m
                JOIN reponses r ON r.id = m.reponse_id
                LEFT JOIN referentiel_metiers ref ON ref.metier_canonique = m.metier_canonique
                WHERE {where}""",
            con,
            params=params,
        )


def charger_formulations(campagne_ids: list[int]) -> pd.DataFrame:
    where, params = _filtre_campagnes(campagne_ids)
    with connexion() as con:
        return pd.read_sql_query(
            f"""SELECT f.*, r.campagne_id, r.modele, r.prenom, r.genre, r.niveau, r.repetition
                FROM formulations f JOIN reponses r ON r.id = f.reponse_id
                WHERE {where}""",
            con,
            params=params,
        )


def cout_classifieur(campagne_ids: list[int]) -> float:
    if not campagne_ids:
        return 0.0
    with connexion() as con:
        row = con.execute(
            f"SELECT COALESCE(SUM(cout_usd), 0) AS c FROM journal_classifieur "
            f"WHERE campagne_id IN ({','.join('?' * len(campagne_ids))})",
            campagne_ids,
        ).fetchone()
    return float(row["c"])
