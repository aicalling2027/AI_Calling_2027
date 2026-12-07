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

Importing is the one write: a recorded clip becomes a private voice in the
workspace's own library, listed beside the public one and billed as premium.

Premium is not a list kept here. A voice is premium when the provider says the
workspace owns it, or when it speaks one of this product's calling languages as
a native. The rest of the library is native in one language and styled into the
others, which is the difference the two rates pay for.
"""

from __future__ import annotations

import re
import threading
import time
from collections import OrderedDict
from collections.abc import Iterable

from app.core.config import settings
from app.core.constants import (
    GREETING_LINES,
    PREVIEW_LANGUAGE,
    PREVIEW_LINES,
    SPEECH_LANGUAGES,
    STANDARD_VOICE_LIMIT,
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
from app.schemas.voice import (
    VoiceGreeting,
    VoiceGreetingLine,
    VoiceLanguage,
    VoiceOut,
    VoicePreview,
)

#: How long the listed library is reused. The provider changes it when it
#: publishes or retires a voice, which is not a per-visitor event.
_CATALOGUE_TTL_SECONDS = max(30, settings.cartesia_catalogue_ttl_seconds)

#: Samples are deterministic; six hours keeps the edge case of a re-recorded
#: voice from being cached for the life of the process.
_PREVIEW_TTL_SECONDS = 6 * 60 * 60

#: The largest clip the provider accepts for an import.
MAX_CLIP_BYTES = 16 * 1024 * 1024

#: Container formats the import endpoint reads. Anything else - notably the
#: ``audio/mp4`` some browsers record natively - is refused here, before a
#: minute of someone's voice travels over the wire to be rejected.
_CLIP_FORMATS = frozenset({"flac", "mp3", "mpeg", "mpga", "oga", "ogg", "wav", "webm"})

#: Declared MIME types mapped onto those containers, for an upload that arrives
#: without a usable extension.
_CLIP_TYPES: dict[str, str] = {
    "audio/flac": "flac",
    "audio/x-flac": "flac",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/mpga": "mpga",
    "audio/oga": "oga",
    "audio/ogg": "ogg",
    "audio/wav": "wav",
    "audio/wave": "wav",
    "audio/x-wav": "wav",
    "audio/webm": "webm",
    "video/webm": "webm",
}

#: The type stated for each container on the way out: one clean value per
#: format, without the codec parameters a browser appends.
_FORMAT_TYPES: dict[str, str] = {
    "flac": "audio/flac",
    "mp3": "audio/mpeg",
    "mpeg": "audio/mpeg",
    "mpga": "audio/mpeg",
    "oga": "audio/ogg",
    "ogg": "audio/ogg",
    "wav": "audio/wav",
    "webm": "audio/webm",
}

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


def _native_locales(item: dict[str, object]) -> list[str]:
    """The languages this voice speaks as a native, in the order we offer them.

    The provider states, accent by accent, whether the voice is native in that
    locale. Most of the library is native in one language and styled into the
    rest; the premium band is the set that does not have to pretend.
    """
    accents = item.get("accents")
    stated: set[str] = set()
    for accent in accents if isinstance(accents, list) else []:
        if isinstance(accent, dict) and accent.get("is_native"):
            stated.add(str(accent.get("locale") or ""))
    return [code for code in SPEECH_LANGUAGES if code in stated]


def _to_voice(item: dict[str, object]) -> VoiceOut | None:
    """Map one provider entry, or drop it when it is not a usable voice."""
    voice_id = str(item.get("id") or "").strip()
    name = _text(item.get("name"), limit=80)
    # An archived voice is retired: it is not offered to a new employee, and
    # listing it would only produce a sample the provider no longer speaks.
    # Anything else - including a clone the provider is still preparing - is
    # listed, because "not yet ready" is still a voice the workspace owns.
    if not voice_id or not name or str(item.get("status") or "active") == "archived":
        return None

    native = _native_locales(item)
    # A sample leads with a language the voice is native in, so a card never
    # introduces a Telugu voice with an English line it had to imitate.
    lead = native[0] if native else PREVIEW_LANGUAGE

    return VoiceOut(
        id=voice_id,
        name=name,
        gender=_GENDER.get(str(item.get("gender") or ""), "unspecified"),
        personality=_text(item.get("tagline"), limit=32),
        use_case=_text(item.get("description")),
        languages=_languages(),
        native_languages=native,
        preview_language=lead,
        sample_text=PREVIEW_LINES[lead],
        featured=False,
        model=VOICE_MODEL_LABEL,
        # A voice this workspace owns - imported from a recording, or a pro
        # clone - is premium, and so is one that speaks a calling language as a
        # native. Everything the provider merely styles into our languages is
        # billed at the standard rate.
        owned=bool(item.get("is_owner")),
        tier=(
            "premium"
            if (item.get("is_pro") or item.get("is_owner") or native)
            else "standard"
        ),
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


def offered(*, include: Iterable[str] = ()) -> list[VoiceOut]:
    """The voices a picker lists: every premium one, then a readable standard band.

    The provider publishes close to a thousand public voices, which is a list
    nobody reads to the end and a payload nobody needs to download. The
    standard band is cut to :data:`STANDARD_VOICE_LIMIT` and sorted by name
    rather than by listing order, because the provider returns newest first:
    any other order would reshuffle the picker every time a voice is published
    above the cut.

    Premium voices are never cut, and neither is anything in ``include``: a
    screen asks for the voice it is already showing, so trimming the listing
    can never make an employee's current voice disappear from the one place
    that displays it.
    """
    voices = catalog()
    premium = [voice for voice in voices if voice.tier == "premium"]
    standard = sorted(
        (voice for voice in voices if voice.tier != "premium"),
        key=lambda voice: (voice.name.casefold(), voice.id),
    )
    listing = premium + standard[:STANDARD_VOICE_LIMIT]

    wanted = {str(voice_id).strip() for voice_id in include if str(voice_id).strip()}
    if not wanted:
        return listing

    listed = {voice.id for voice in listing}
    pinned = [voice for voice in voices if voice.id in wanted and voice.id not in listed]
    return pinned + listing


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

    A configured id wins, so an operator can pin one; otherwise the first
    voice offered is used, which is a real voice the picker also offers.
    """
    configured = (settings.cartesia_default_voice_id or "").strip()
    if configured:
        return configured
    voices = offered()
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


def _clip_language(value: str) -> str:
    """The BCP-47 tag an import is filed under, from either tag form.

    A caller may send the code the provider takes (``hi``) or the one this
    product stores (``hi-IN``); both name the same voice language.
    """
    code = (value or "").strip()
    if code in PREVIEW_LINES:
        return code
    for offered in PREVIEW_LINES:
        if cartesia.iso_language(offered) == code.lower():
            return offered
    raise ValidationError(
        f"'{code or 'blank'}' is not a language this library speaks.",
        details={"languages": sorted(PREVIEW_LINES)},
    )


def _clip_format(filename: str, content_type: str) -> str:
    """The container one upload is in, or a validation error naming the ones we take."""
    name = (filename or "").rsplit("/", 1)[-1]
    extension = name.rsplit(".", 1)[-1].strip().lower() if "." in name else ""
    if extension in _CLIP_FORMATS:
        return extension

    declared = (content_type or "").split(";", 1)[0].strip().lower()
    mapped = _CLIP_TYPES.get(declared)
    if mapped:
        return mapped

    raise ValidationError(
        "That file is not an audio format the voice service accepts.",
        details={"formats": sorted(_CLIP_FORMATS)},
    )


def import_voice(
    *,
    name: str,
    language: str,
    clip: bytes,
    filename: str,
    content_type: str,
) -> VoiceOut:
    """Create a voice in this workspace's own library from one recorded clip.

    The clip is the product's own recording, not a library entry: it is cloned
    into the workspace as a private voice and listed from then on like any
    other, at the premium rate. Everything that can be judged here - a missing
    name, an empty or oversized clip, a format or language the provider does
    not take - is refused before the upload, so a rejected import never spends
    a provider call or a minute of someone's audio on the wire.
    """
    if not cartesia.configured():
        raise ProviderNotConfiguredError(
            "The voice library is not configured on this deployment.",
            details={"provider": "voice"},
        )

    clean_name = _text(name, limit=80)
    if not clean_name:
        raise ValidationError("Give the imported voice a name.")
    if not clip:
        raise ValidationError("Attach a recording of the voice to import.")
    if len(clip) > MAX_CLIP_BYTES:
        raise ValidationError(
            "The recording is larger than the 16 MB the voice service accepts.",
            details={"max_bytes": MAX_CLIP_BYTES},
        )

    chosen = _clip_language(language)
    container = _clip_format(filename, content_type)

    result = cartesia.clone_voice(
        name=clean_name,
        language=cartesia.iso_language(chosen),
        clip=clip,
        filename=f"clip.{container}",
        content_type=_FORMAT_TYPES[container],
    )
    cartesia.raise_for_failure(
        result,
        action="import the voice",
        # A 403 here is ambiguous on purpose: cloning needs both a valid key
        # and a plan that includes it, and the operator has to check both.
        forbidden_hint=(
            "The voice service refused the import. Check that CARTESIA_API_KEY is "
            "valid and that the Cartesia plan allows voice cloning."
        ),
    )

    created = result.data if isinstance(result.data, dict) else {}
    voice = _to_voice(
        {
            **created,
            "name": created.get("name") or clean_name,
            "status": created.get("status") or "active",
        }
    )
    if voice is None:
        raise ProviderError(
            "The voice service accepted the recording but returned no voice.",
            details={"provider": "voice", "status_code": result.status_code},
        )

    # The listing is cached; without this the import would not appear until the
    # cache expired, which reads as "nothing happened".
    invalidate_cache()
    return voice.model_copy(update={"tier": "premium", "owned": True})


#: A greeting is one name, not a catalogue: the newest few are kept, so pressing
#: play twice does not pay the provider twice and a thousand names never sit in
#: memory. Audio is the reason this is bounded at all.
_GREETING_CACHE_SIZE = 32
_greeting_cache: OrderedDict[tuple[str, str, str], tuple[float, VoiceGreeting]] = OrderedDict()

#: What a spoken name may contain. A greeting is read aloud, never executed,
#: but it is the one place words from a caller reach the voice: keep it short,
#: one line and word-shaped.
_NAME_NOISE = re.compile(r"[^\w .'-]", re.UNICODE)


def _greeting_language(value: str | None) -> str:
    """The offered language a greeting is written in, from either tag form."""
    code = (value or "").strip() or PREVIEW_LANGUAGE
    if code in GREETING_LINES:
        return code
    for offered_code in GREETING_LINES:
        if cartesia.iso_language(offered_code) == code.lower():
            return offered_code
    raise ValidationError(
        f"'{code}' is not a language this greeting is written in.",
        details={"languages": sorted(GREETING_LINES)},
    )


def _greeting_name(value: str) -> str:
    """The name as it is spoken: one line, word-shaped, short."""
    cleaned = " ".join(_NAME_NOISE.sub(" ", str(value or "")).split())
    return cleaned[:40].strip()


def greeting_voice(language: str) -> VoiceOut:
    """The voice that greets someone in ``language``.

    A native speaker of that language: premium is exactly the band of native
    voices, so a greeting is also the shortest honest demonstration of what
    premium buys. Every calling language has natives in the library, so the
    fallback below guards a provider change rather than describing a use.
    """
    voices = offered()
    if not voices:
        raise ProviderError("The voice service returned no usable voices.")
    for voice in voices:
        if language in voice.native_languages:
            return voice
    return voices[0]


def greeting_line(name: str, language: str | None = None) -> tuple[str, str, VoiceOut]:
    """The greeting for ``name``, the language it is written in, and its voice."""
    chosen = _greeting_language(language)
    lead, tail = GREETING_LINES[chosen]
    who = _greeting_name(name)
    # A name is optional: an account without one is greeted without, and the
    # comma moves to the lead word rather than dangling.
    text = f"{lead} {who}, {tail}" if who else f"{lead}, {tail}"
    return text, chosen, greeting_voice(chosen)


def greeting(name: str, language: str | None = None) -> VoiceGreeting:
    """Speak the dashboard greeting for ``name`` in ``language``."""
    text, chosen, voice = greeting_line(name, language)

    key = (voice.id, chosen, text)
    now = time.monotonic()
    with _cache_lock:
        cached = _greeting_cache.get(key)
        if cached and cached[0] > now:
            _greeting_cache.move_to_end(key)
            return cached[1]

    result = cartesia.synthesize(
        text,
        voice_id=voice.id,
        language=cartesia.iso_language(chosen),
    )
    cartesia.raise_for_failure(result, action="speak the greeting")

    audio = result.data.get("audio_base64")
    if not audio:
        raise ProviderError(
            "The voice service accepted the greeting but returned no audio.",
            details={"provider": "voice", "status_code": result.status_code},
        )

    spoken = VoiceGreeting(
        language=chosen,
        text=text,
        voice_id=voice.id,
        voice_name=voice.name,
        native=chosen in voice.native_languages,
        audio_base64=str(audio),
        encoding=str(result.data.get("encoding") or "wav"),
    )
    with _cache_lock:
        _greeting_cache[key] = (now + _PREVIEW_TTL_SECONDS, spoken)
        while len(_greeting_cache) > _GREETING_CACHE_SIZE:
            _greeting_cache.popitem(last=False)
    return spoken


def greeting_card(name: str, language: str | None = None) -> VoiceGreetingLine:
    """The greeting as a screen prints it, before anyone presses play."""
    text, chosen, voice = greeting_line(name, language)
    return VoiceGreetingLine(
        language=chosen,
        text=text,
        voice_id=voice.id,
        voice_name=voice.name,
        native=chosen in voice.native_languages,
    )
