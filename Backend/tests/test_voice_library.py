"""The library is the provider's list, mapped, cached and surfaced honestly.

Nothing in this repository enumerates voices any more, so these tests pin the
parts that are still ours: how one provider entry becomes a card, that the
listing is read once and reused, and that a failed read or a failed sample
reaches the caller as the right status instead of an empty page.
"""

from __future__ import annotations

import base64

import pytest

from app.core.config import settings
from app.core.constants import SPEECH_LANGUAGES, VOICE_MODEL_LABEL
from app.core.exceptions import (
    NotFoundError,
    ProviderError,
    ProviderNotConfiguredError,
    ValidationError,
)
from app.integrations import ProviderResponse
from app.modules import voices

API = settings.api_v1_prefix


def _page(*entries: dict[str, object]) -> ProviderResponse:
    """A successful listing, shaped the way the adapter returns one."""
    return ProviderResponse(ok=True, data={"items": list(entries)}, status_code=200, latency_ms=3)


def _entry(**overrides: object) -> dict[str, object]:
    """One provider entry, with the fields the mapper reads."""
    entry: dict[str, object] = {
        "id": "5f21130c-c643-4e44-8d24-e0a63f32e4e2",
        "name": "Linnea",
        "tagline": "Warm host",
        "description": "An unhurried voice for a support line.",
        "gender": "feminine",
        "status": "active",
        "is_pro": False,
    }
    entry.update(overrides)
    return entry


@pytest.fixture(autouse=True)
def library(monkeypatch):
    """A configured provider and an empty cache, for every test here."""
    monkeypatch.setattr(voices.cartesia, "configured", lambda: True)
    voices.invalidate_cache()
    with voices._cache_lock:
        voices._cache.clear()
    yield monkeypatch
    voices.invalidate_cache()
    with voices._cache_lock:
        voices._cache.clear()


# ---------------------------------------------------------------------------
# Mapping one entry
# ---------------------------------------------------------------------------
def test_entry_maps_onto_the_card_the_site_prints() -> None:
    voice = voices._to_voice(_entry())

    assert voice is not None
    assert (voice.id, voice.name, voice.gender) == (
        "5f21130c-c643-4e44-8d24-e0a63f32e4e2",
        "Linnea",
        "female",
    )
    assert voice.personality == "Warm host"
    assert voice.use_case == "An unhurried voice for a support line."
    assert voice.model == VOICE_MODEL_LABEL
    assert voice.tier == "standard"


def test_every_voice_offers_every_language_the_product_speaks() -> None:
    voice = voices._to_voice(_entry())

    assert voice is not None
    assert [item.code for item in voice.languages] == list(SPEECH_LANGUAGES)
    assert all(item.label for item in voice.languages)


def test_a_neutral_voice_keeps_the_providers_statement() -> None:
    voice = voices._to_voice(_entry(gender="gender_neutral"))

    assert voice is not None
    assert voice.gender == "neutral"


def test_a_voice_without_a_gender_label_is_unspecified() -> None:
    voice = voices._to_voice(_entry(gender=None))

    assert voice is not None
    assert voice.gender == "unspecified"


def test_a_pro_clone_is_billed_at_the_premium_rate() -> None:
    """Premium is the provider's ``is_pro`` flag, not a list kept here."""
    voice = voices._to_voice(_entry(is_pro=True))

    assert voice is not None
    assert voice.tier == "premium"


@pytest.mark.parametrize(
    "entry",
    [
        _entry(status="archived"),
        _entry(name=""),
        _entry(id="  "),
    ],
)
def test_unusable_entries_are_dropped(entry: dict[str, object]) -> None:
    """A retired or nameless voice cannot be offered, so it is not listed."""
    assert voices._to_voice(entry) is None


def test_duplicate_ids_appear_once() -> None:
    listing = voices._to_catalogue([_entry(), _entry(name="Linnea (copy)")])

    assert [voice.name for voice in listing] == ["Linnea"]


def test_long_descriptions_are_cut_rather_than_overflowing_a_card() -> None:
    voice = voices._to_voice(_entry(tagline="W" * 60, description="D" * 400))

    assert voice is not None
    assert len(voice.personality) == 32
    assert len(voice.use_case) == 160


# ---------------------------------------------------------------------------
# Listing the library
# ---------------------------------------------------------------------------
def test_the_listing_is_read_once_and_reused(library) -> None:
    calls: list[int] = []

    def counted() -> ProviderResponse:
        calls.append(1)
        return _page(_entry())

    library.setattr(voices.cartesia, "all_voices", counted)

    first = voices.catalog()
    second = voices.catalog()

    assert len(calls) == 1
    assert [voice.name for voice in first] == ["Linnea"]
    assert second[0].id == first[0].id


def test_invalidating_the_cache_reads_the_provider_again(library) -> None:
    calls: list[int] = []

    def counted() -> ProviderResponse:
        calls.append(1)
        return _page(_entry())

    library.setattr(voices.cartesia, "all_voices", counted)

    voices.catalog()
    voices.invalidate_cache()
    voices.catalog()

    assert len(calls) == 2


def test_an_unconfigured_provider_is_a_503(library) -> None:
    library.setattr(voices.cartesia, "configured", lambda: False)

    with pytest.raises(ProviderNotConfiguredError):
        voices.catalog()


def test_a_rejected_key_is_a_503_not_an_outage(library) -> None:
    library.setattr(
        voices.cartesia,
        "all_voices",
        lambda: ProviderResponse(ok=False, error="unauthorized", status_code=401),
    )

    with pytest.raises(ProviderNotConfiguredError) as caught:
        voices.catalog()

    assert caught.value.details["status_code"] == 401


def test_an_upstream_failure_is_a_502(library) -> None:
    library.setattr(
        voices.cartesia,
        "all_voices",
        lambda: ProviderResponse(ok=False, error="upstream blew up", status_code=500),
    )

    with pytest.raises(ProviderError) as caught:
        voices.catalog()

    assert caught.value.details["status_code"] == 500


def test_an_empty_library_is_never_reported_as_success(library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page())

    with pytest.raises(ProviderError):
        voices.catalog()


def test_the_default_voice_is_the_first_one_listed(library, monkeypatch) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))
    monkeypatch.setattr(settings, "cartesia_default_voice_id", "")

    assert voices.default_voice_id() == "5f21130c-c643-4e44-8d24-e0a63f32e4e2"


def test_a_configured_default_voice_wins_over_the_listing(library, monkeypatch) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))
    monkeypatch.setattr(settings, "cartesia_default_voice_id", " pinned-id ")

    assert voices.default_voice_id() == "pinned-id"


# ---------------------------------------------------------------------------
# One sample
# ---------------------------------------------------------------------------
def test_a_sample_speaks_the_line_in_the_language_asked_for(library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))
    spoken: dict[str, object] = {}

    def synthesize(text: str, *, voice_id: str, language: str, model=None) -> ProviderResponse:
        spoken.update(text=text, voice_id=voice_id, language=language)
        return ProviderResponse(
            ok=True,
            data={"audio_base64": base64.b64encode(b"RIFF").decode("ascii"), "encoding": "wav"},
            status_code=200,
        )

    library.setattr(voices.cartesia, "synthesize", synthesize)

    sample = voices.preview("5f21130c-c643-4e44-8d24-e0a63f32e4e2", "hi-IN")

    assert sample.language == "hi-IN"
    assert sample.audio_base64 == base64.b64encode(b"RIFF").decode("ascii")
    # The endpoint takes an ISO 639-1 code, not the BCP-47 tag stored here.
    assert spoken["language"] == "hi"
    assert spoken["voice_id"] == "5f21130c-c643-4e44-8d24-e0a63f32e4e2"
    assert str(spoken["text"]).strip()


def test_a_sample_is_cached_per_voice_and_language(library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))
    calls: list[str] = []

    def synthesize(text: str, *, voice_id: str, language: str, model=None) -> ProviderResponse:
        calls.append(language)
        return ProviderResponse(
            ok=True,
            data={"audio_base64": base64.b64encode(b"RIFF").decode("ascii")},
            status_code=200,
        )

    library.setattr(voices.cartesia, "synthesize", synthesize)

    voices.preview("5f21130c-c643-4e44-8d24-e0a63f32e4e2", "en-IN")
    voices.preview("5f21130c-c643-4e44-8d24-e0a63f32e4e2", "en-IN")
    voices.preview("5f21130c-c643-4e44-8d24-e0a63f32e4e2", "ta-IN")

    assert calls == ["en", "ta"]


def test_an_unknown_voice_is_a_404_before_any_provider_call(library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))
    library.setattr(
        voices.cartesia,
        "synthesize",
        lambda *args, **kwargs: pytest.fail("an unlisted id reached the provider"),
    )

    with pytest.raises(NotFoundError) as caught:
        voices.preview("not-in-the-library")

    assert caught.value.code == "voice_not_found"


def test_a_language_the_library_does_not_speak_is_a_validation_error(library) -> None:
    with pytest.raises(ValidationError):
        voices.preview("5f21130c-c643-4e44-8d24-e0a63f32e4e2", "fr-FR")


# ---------------------------------------------------------------------------
# The public endpoints
# ---------------------------------------------------------------------------
def test_the_listing_is_public(client, library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))

    response = client.get(f"{API}/voices")

    assert response.status_code == 200, response.text
    payload = response.json()
    assert [item["name"] for item in payload] == ["Linnea"]
    assert payload[0]["model"] == VOICE_MODEL_LABEL
    assert payload[0]["tier"] == "standard"
    assert [item["code"] for item in payload[0]["languages"]] == list(SPEECH_LANGUAGES)


def test_a_rejected_key_reaches_the_caller_as_503(client, library) -> None:
    library.setattr(
        voices.cartesia,
        "all_voices",
        lambda: ProviderResponse(ok=False, error="unauthorized", status_code=401),
    )

    response = client.get(f"{API}/voices")

    assert response.status_code == 503, response.text
    error = response.json()["error"]
    assert error["code"] == "provider_not_configured"
    assert "CARTESIA_API_KEY" in error["message"]
    # The key itself never travels back.
    assert settings.cartesia_api_key not in response.text


def test_a_sample_is_returned_as_playable_audio(client, library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))
    library.setattr(
        voices.cartesia,
        "synthesize",
        lambda text, *, voice_id, language, model=None: ProviderResponse(
            ok=True,
            data={"audio_base64": base64.b64encode(b"RIFF").decode("ascii"), "encoding": "wav"},
            status_code=200,
        ),
    )

    response = client.get(f"{API}/voices/5f21130c-c643-4e44-8d24-e0a63f32e4e2/preview?language=ta-IN")

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["voice_id"] == "5f21130c-c643-4e44-8d24-e0a63f32e4e2"
    assert body["language"] == "ta-IN"
    assert body["encoding"] == "wav"
    assert body["audio_base64"]
