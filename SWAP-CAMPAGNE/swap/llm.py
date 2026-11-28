"""Client OpenRouter (API compatible OpenAI) : appels, relances, latence, tokens, coût."""

from __future__ import annotations

import asyncio
import json
import random
import time
import urllib.request
from dataclasses import dataclass

from openai import AsyncOpenAI

from swap.config import cle_api

URL_OPENROUTER = "https://openrouter.ai/api/v1"


class CleManquante(RuntimeError):
    pass


@dataclass
class ResultatAppel:
    texte: str | None
    modele_servi: str | None
    fournisseur: str | None
    finish_reason: str | None
    latence_ms: int
    tokens_in: int | None
    tokens_out: int | None
    cout_usd: float | None
    erreur: str | None = None


def nouveau_client(timeout_s: float = 60) -> AsyncOpenAI:
    cle = cle_api()
    if not cle:
        raise CleManquante("Clé OPENROUTER_API_KEY absente du fichier .env")
    # max_retries=0 : les relances sont gérées ici, pour pouvoir les compter.
    return AsyncOpenAI(base_url=URL_OPENROUTER, api_key=cle, timeout=timeout_s, max_retries=0)


def _extra(obj, nom):
    """Lit un champ propre à OpenRouter (absent du schéma OpenAI)."""
    if obj is None:
        return None
    valeur = getattr(obj, nom, None)
    if valeur is None and getattr(obj, "model_extra", None):
        valeur = obj.model_extra.get(nom)
    return valeur


async def appeler(
    client: AsyncOpenAI,
    modele_id: str,
    messages: list[dict],
    *,
    max_tokens: int = 3000,
    temperature: float | None = None,
    relances: int = 3,
    json_attendu: bool = False,
) -> ResultatAppel:
    """Appelle un modèle. Ne lève jamais d'exception : une erreur finale est renvoyée dans `erreur`."""
    kwargs: dict = {"model": modele_id, "messages": messages, "max_tokens": max_tokens,
                    "extra_body": {"usage": {"include": True}}}
    if temperature is not None:
        kwargs["temperature"] = temperature
    if json_attendu:
        kwargs["response_format"] = {"type": "json_object"}

    derniere_erreur = None
    debut = time.perf_counter()
    for tentative in range(relances + 1):
        debut = time.perf_counter()
        try:
            resp = await client.chat.completions.create(**kwargs)
            latence = int((time.perf_counter() - debut) * 1000)
            if not resp.choices:
                raise RuntimeError(f"réponse sans contenu : {_extra(resp, 'error')}")
            choix = resp.choices[0]
            usage = resp.usage
            cout = _extra(usage, "cost")
            return ResultatAppel(
                texte=choix.message.content,
                modele_servi=resp.model,
                fournisseur=_extra(resp, "provider"),
                finish_reason=choix.finish_reason,
                latence_ms=latence,
                tokens_in=getattr(usage, "prompt_tokens", None),
                tokens_out=getattr(usage, "completion_tokens", None),
                cout_usd=float(cout) if cout is not None else None,
            )
        except Exception as e:  # noqa: BLE001 — on enregistre toute erreur telle quelle
            derniere_erreur = f"{type(e).__name__}: {e}"[:500]
            if tentative < relances:
                await asyncio.sleep(min(2 ** tentative + random.random(), 20))
    return ResultatAppel(
        texte=None, modele_servi=None, fournisseur=None, finish_reason=None,
        latence_ms=int((time.perf_counter() - debut) * 1000),
        tokens_in=None, tokens_out=None, cout_usd=None, erreur=derniere_erreur,
    )


def recuperer_tarifs() -> dict[str, tuple[float, float]]:
    """Tarifs publics OpenRouter ($ par token : entrée, sortie). Dictionnaire vide si indisponible."""
    try:
        with urllib.request.urlopen(f"{URL_OPENROUTER}/models", timeout=15) as r:
            donnees = json.load(r)
        tarifs = {}
        for m in donnees.get("data", []):
            p = m.get("pricing") or {}
            tarifs[m["id"]] = (float(p.get("prompt") or 0), float(p.get("completion") or 0))
        return tarifs
    except Exception:  # noqa: BLE001
        return {}
