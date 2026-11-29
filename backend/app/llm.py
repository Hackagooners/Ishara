"""Turn an ordered list of signs into one Darija sentence and its French translation."""

import json
import logging
import re

import httpx

from .config import Settings

log = logging.getLogger("ishara.llm")

SYSTEM_PROMPT = """You translate Moroccan Sign Language (LSM) into Moroccan Darija.
You receive an ordered list of signs. Each sign has an id, its Darija meaning and its French meaning.
Write what the signer means as ONE short, natural sentence, the way a Moroccan would say it out loud.
Rules:
- Keep the order and meaning of the signs. Add only the small words needed to sound natural.
- "darija" is Moroccan Darija in Arabic script (not Modern Standard Arabic).
- "french" is the same sentence in natural French.
- Answer with JSON only: {"darija": "...", "french": "..."}"""

ARABIC = re.compile(r"[؀-ۿ]")
MAX_LEN = 300


def fallback(signs: list[dict]) -> dict:
    return {
        "darija": " ".join(s["ar"] for s in signs),
        "french": " ".join(s["fr"] for s in signs),
        "source": "fallback",
    }


def _valid(darija: object, french: object) -> bool:
    return (
        isinstance(darija, str)
        and isinstance(french, str)
        and 0 < len(darija) <= MAX_LEN
        and 0 < len(french) <= MAX_LEN
        and bool(ARABIC.search(darija))
    )


async def compose(signs: list[dict], settings: Settings, client: httpx.AsyncClient) -> dict:
    if not settings.has_llm:
        return fallback(signs)

    user = json.dumps(
        [{"id": s["gloss"], "darija": s["ar"], "french": s["fr"]} for s in signs],
        ensure_ascii=False,
    )
    try:
        resp = await client.post(
            f"{settings.deepseek_base_url}/chat/completions",
            headers={"Authorization": f"Bearer {settings.deepseek_api_key}"},
            json={
                "model": settings.deepseek_model,
                "temperature": 0.2,
                "max_tokens": 200,
                "response_format": {"type": "json_object"},
                "messages": [
                    {"role": "system", "content": SYSTEM_PROMPT},
                    {"role": "user", "content": user},
                ],
            },
            timeout=20,
        )
        resp.raise_for_status()
        content = resp.json()["choices"][0]["message"]["content"]
        data = json.loads(content)
        darija, french = data.get("darija"), data.get("french")
        if not _valid(darija, french):
            raise ValueError(f"unexpected model output: {content[:200]!r}")
        return {"darija": darija.strip(), "french": french.strip(), "source": "llm"}
    except Exception as exc:  # any provider problem falls back to plain concatenation
        log.warning("deepseek failed, using fallback: %s", exc)
        return fallback(signs)
