"""The voice library and its preview samples, read from Cartesia.

The catalogue is not a table in this repository: it is whatever the provider
publishes, listed once and reused for a few minutes. A voice's id is the
provider's own, so what an employee stores is exactly what the speech endpoint
takes - there is no second identifier to keep in step.

Previews are synthesised here rather than played from the provider's own
preview file. The sentence and the language are chosen server-side, so this
endpoint cannot be turned into free text-to-speech, and a sample exists in every
language the library offers instead of only the language the voice was tuned
for.
"""

from __future__ import annotations

import threading
import time
from collections.abc import Iterable

from app.core.config import settings
from app.core.constants import (
    PREVIEW_LANGUAGE,
    PREVIEW_LINES,
    SPEECH_LANGUAGES,
    SUPPORTED_LANGUAGES,
    VOICE_MODEL_LABEL,
)
from app.core.exceptions import (
    NotFoundError,
    ProviderError,
    ProviderNotConfiguredError,
    ValidationError,
)
from app.integrations import cartesia
from app.schemas.voice import VoiceLanguage, VoiceOut, VoicePreview

#: How long the listed library is reused. The provider changes it when it
#: publishes or retires a voice, which is not a per-visitor event.
_CATALOGUE_TTL_SECONDS = max(30, settings.cartesia_catalogue_ttl_seconds)

#: Samples are deterministic; six hours keeps the edge case of a re-recorded
#: voice from being cached for the life of the process.
_PREVIEW_TTL_SECONDS = 6 * 60 * 60

_catalogue: tuple[float, list[VoiceOut]] | None = None
_catalogue_lock = threading.Lock()

_cache: dict[tuple[str, str], tuple[float, VoicePreview]] = {}
_cache_lock = threading.Lock()

#: The provider's gender vocabulary mapped onto the one the site filters by.
#: ``gender_neutral`` is kept as itself rather than folded into "unspecified":
#: the provider is stating something, and "not stated" would erase it.
_GENDER: dict[str, str] = {
    "feminine": "female",
    "masculine": "male",
    "gender_neutral": "neutral",
}

#: Every voice speaks every language this product offers - Cartesia renders a
#: language with the voice's own accent - so the list is uniform by design.
_LANGUAGES: list[VoiceLanguage] = [
    VoiceLanguage(code=code, label=SUPPORTED_LANGUAGES.get(code, code))
    for code in SPEECH_LANGUAGES
]


def _languages() -> list[VoiceLanguage]:
    """A copy per voice, so a caller cannot edit the shared list."""
    return [VoiceLanguage(code=item.code, label=item.label) for item in _LANGUAGES]


def _text(value: object, *, limit: int = 160) -> str:
    cleaned = " ".join(str(value or "").split())
    return cleaned[:limit]


def _to_voice(item: dict[str, object]) -> VoiceOut | None:
    """Map one provider entry, or drop it when it is not a usable voice."""
    voice_id = str(item.get("id") or "").strip()
    name = _text(item.get("name"), limit=80)
    # An archived voice is retired: it is not offered to a new employee, and
    # listing it would only produce a sample the provider no longer speaks.
    if not voice_id or not name or str(item.get("status") or "active") != "active":
        return None

    return VoiceOut(
        id=voice_id,
        name=name,
        gender=_GENDER.get(str(item.get("gender") or ""), "unspecified"),
        personality=_text(item.get("tagline"), limit=32),
        use_case=_text(item.get("description")),
        languages=_languages(),
        preview_language=PREVIEW_LANGUAGE,
        sample_text=PREVIEW_LINES[PREVIEW_LANGUAGE],
        featured=False,
        model=VOICE_MODEL_LABEL,
        # A pro voice clone is the provider's own premium product; everything
        # in the public library is billed at the standard rate.
        tier="premium" if bool(item.get("is_pro")) else "standard",
    )


def _to_catalogue(items: Iterable[object]) -> list[VoiceOut]:
    voices: list[VoiceOut] = []
    seen: set[str] = set()
    for item in items:
        if not isinstance(item, dict):
            continue
        voice = _to_voice(item)
        if voice is None or voice.id in seen:
            continue
        seen.add(voice.id)
        voices.append(voice)
    return voices


def invalidate_cache() -> None:
    """Forget the listed library, so the next read fetches it again."""
    global _catalogue
    with _catalogue_lock:
        _catalogue = None


def catalog() -> list[VoiceOut]:
    """Every voice the library offers, in the order the provider lists them."""
    global _catalogue

    if not cartesia.configured():
        raise ProviderNotConfiguredError(
            "The voice library is not configured on this deployment.",
            details={"provider": "voice"},
        )

    now = time.monotonic()
    with _catalogue_lock:
        cached = _catalogue
    if cached and cached[0] > now:
        return cached[1]

    result = cartesia.all_voices()
    cartesia.raise_for_failure(result, action="read the voice library")

    items = result.data.get("items")
    voices = _to_catalogue(items if isinstance(items, list) else [])
    if not voices:
        raise ProviderError(
            "The voice service returned no usable voices.",
            details={"provider": "voice", "status_code": result.status_code},
        )

    with _catalogue_lock:
        _catalogue = (now + _CATALOGUE_TTL_SECONDS, voices)
    return voices


def _voice(voice_id: str) -> VoiceOut:
    for voice in catalog():
        if voice.id == voice_id:
            return voice
    raise NotFoundError(
        f"Unknown voice '{voice_id}'.",
        code="voice_not_found",
    )


def default_voice_id() -> str:
    """The voice written on an employee that arrives without one.

    A configured id wins, so an operator can pin one; otherwise the first voice
    in the library is used, which is a real voice the picker also offers.
    """
    configured = (settings.cartesia_default_voice_id or "").strip()
    if configured:
        return configured
    voices = catalog()
    if not voices:
        raise ProviderError("The voice service returned no usable voices.")
    return voices[0].id


def preview(voice_id: str, language: str | None = None) -> VoicePreview:
    """Return a short base64 sample of ``voice_id`` in ``language``."""
    chosen = language or PREVIEW_LANGUAGE
    if chosen not in PREVIEW_LINES:
        raise ValidationError(
            f"'{chosen}' is not a language this voice can speak.",
            details={"languages": sorted(PREVIEW_LINES)},
        )

    # Resolved before synthesising: an id the library does not list is a 404,
    # never a provider call.
    voice = _voice(voice_id)

    key = (voice.id, chosen)
    now = time.monotonic()
    with _cache_lock:
        cached = _cache.get(key)
        if cached and cached[0] > now:
            return cached[1]

    result = cartesia.synthesize(
        PREVIEW_LINES[chosen],
        voice_id=voice.id,
        language=cartesia.iso_language(chosen),
    )
    # A rejected key is a configuration problem, not a synthesis failure: it has
    # to reach the operator as 503 rather than a generic 502.
    cartesia.raise_for_failure(result, action="synthesise a voice sample")

    audio = result.data.get("audio_base64")
    if not audio:
        raise ProviderError(
            "The voice service accepted the request but returned no audio.",
            details={"provider": "voice", "status_code": result.status_code},
        )

    sample = VoicePreview(
        voice_id=voice.id,
        language=chosen,
        audio_base64=str(audio),
        encoding=str(result.data.get("encoding") or "wav"),
    )
    with _cache_lock:
        _cache[key] = (now + _PREVIEW_TTL_SECONDS, sample)
    return sample
