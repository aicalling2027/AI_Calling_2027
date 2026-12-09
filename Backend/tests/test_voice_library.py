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
from app.core.constants import (
    PREVIEW_LANGUAGE,
    PREVIEW_LINES,
    SPEECH_LANGUAGES,
    STANDARD_VOICE_LIMIT,
    VOICE_MODEL_LABEL,
)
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
        "accents": [],
    }
    entry.update(overrides)
    return entry


@pytest.fixture(autouse=True)
def library(monkeypatch):
    """A configured provider and an empty cache, for every test here."""
    monkeypatch.setattr(voices.cartesia, "configured", lambda: True)
    # One voice, so a test that only cares about a sentence never reaches the
    # provider; the tests about listing replace this with their own page.
    monkeypatch.setattr(voices.cartesia, "all_voices", lambda: _page(_entry()))
    voices.invalidate_cache()
    with voices._cache_lock:
        voices._cache.clear()
        voices._greeting_cache.clear()
    yield monkeypatch
    voices.invalidate_cache()
    with voices._cache_lock:
        voices._cache.clear()
        voices._greeting_cache.clear()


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


def test_a_voice_the_provider_is_still_preparing_is_listed() -> None:
    """Only retirement removes a voice: a clone mid-preparation is already ours.

    The provider lists a new clone under a transitional status. Dropping it would
    hide the voice the workspace just imported, so the next listing after an
    import would contradict the import itself.
    """
    for status in ("processing", "pending", "active", None):
        voice = voices._to_voice(_entry(status=status, is_owner=True))

        assert voice is not None, status
        assert voice.tier == "premium"
        assert voice.owned is True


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


def _clone(**overrides: object) -> ProviderResponse:
    """One provider answer to a clone: the created voice's metadata."""
    payload: dict[str, object] = {
        "id": "c10ne000-0000-4000-8000-000000000001",
        "name": "Asha",
        "language": "en",
        "access": "private",
        "visibility": "owner",
        "status": "active",
    }
    payload.update(overrides)
    return ProviderResponse(ok=True, data=payload, status_code=200, latency_ms=420)


#: A body a browser would actually produce: RIFF, then anything.
_CLIP = b"RIFF" + b"\x00" * 64


@pytest.fixture()
def clone(library):
    """Capture the clone call, and answer with a created voice."""
    sent: dict[str, object] = {}

    def clone_voice(
        *, name: str, language: str, clip: bytes, filename: str, content_type: str
    ) -> ProviderResponse:
        sent.update(
            name=name, language=language, clip=clip, filename=filename, content_type=content_type
        )
        return _clone(name=name)

    library.setattr(voices.cartesia, "clone_voice", clone_voice)
    return sent


# ---------------------------------------------------------------------------
# Importing a voice
# ---------------------------------------------------------------------------
def test_an_owned_voice_is_premium_and_flagged_as_mine() -> None:
    """The workspace's own voices are what the picker's "My voices" tab lists."""
    voice = voices._to_voice(_entry(is_owner=True))

    assert voice is not None
    assert (voice.tier, voice.owned) == ("premium", True)


def test_a_voice_from_the_shared_library_is_neither_owned_nor_premium() -> None:
    voice = voices._to_voice(_entry(is_owner=False, is_pro=False))

    assert voice is not None
    assert (voice.tier, voice.owned) == ("standard", False)


def test_an_import_lands_in_the_workspace_as_a_premium_voice(library, clone) -> None:
    voice = voices.import_voice(
        name="  Asha  ",
        language="en-IN",
        clip=_CLIP,
        filename="take.webm",
        content_type="audio/webm;codecs=opus",
    )

    assert (voice.name, voice.tier, voice.owned) == ("Asha", "premium", True)
    # The provider takes an ISO 639-1 code and one clean container type; the
    # browser's codec parameter never leaves this service.
    assert clone["name"] == "Asha"
    assert clone["language"] == "en"
    assert clone["filename"] == "clip.webm"
    assert clone["content_type"] == "audio/webm"
    assert clone["clip"] == _CLIP


def test_a_short_language_code_is_accepted_and_sent_as_itself(library, clone) -> None:
    voices.import_voice(
        name="Asha", language="hi", clip=_CLIP, filename="take.wav", content_type="audio/wav"
    )

    assert clone["language"] == "hi"


def test_an_import_forces_the_next_listing_to_read_the_provider_again(library, clone) -> None:
    calls: list[int] = []

    def all_voices() -> ProviderResponse:
        calls.append(1)
        return _page(_entry())

    library.setattr(voices.cartesia, "all_voices", all_voices)

    voices.catalog()
    voices.import_voice(
        name="Asha", language="en-IN", clip=_CLIP, filename="take.wav", content_type="audio/wav"
    )
    voices.catalog()

    assert len(calls) == 2


@pytest.mark.parametrize(
    "name, language, clip, filename, content_type",
    [
        ("   ", "en-IN", _CLIP, "take.wav", "audio/wav"),
        ("Asha", "en-IN", b"", "take.wav", "audio/wav"),
        ("Asha", "en-IN", _CLIP, "take.m4a", "audio/mp4"),
        ("Asha", "fr-FR", _CLIP, "take.wav", "audio/wav"),
    ],
)
def test_an_unusable_upload_is_refused_before_any_provider_call(
    library, name, language, clip, filename, content_type
) -> None:
    """A rejection must not spend a provider call, or a voice, on the import."""
    library.setattr(
        voices.cartesia,
        "clone_voice",
        lambda **kwargs: pytest.fail("an unusable upload reached the provider"),
    )

    with pytest.raises(ValidationError):
        voices.import_voice(
            name=name, language=language, clip=clip, filename=filename, content_type=content_type
        )


def test_an_oversized_recording_is_refused_before_any_provider_call(library) -> None:
    """16 MB is the provider's ceiling; refusing earlier saves the upload."""
    library.setattr(
        voices.cartesia,
        "clone_voice",
        lambda **kwargs: pytest.fail("an oversized clip reached the provider"),
    )

    with pytest.raises(ValidationError) as caught:
        voices.import_voice(
            name="Asha",
            language="en-IN",
            clip=b"x" * (voices.MAX_CLIP_BYTES + 1),
            filename="take.wav",
            content_type="audio/wav",
        )

    assert caught.value.details["max_bytes"] == voices.MAX_CLIP_BYTES


def test_importing_without_a_provider_is_a_503(library) -> None:
    library.setattr(voices.cartesia, "configured", lambda: False)

    with pytest.raises(ProviderNotConfiguredError):
        voices.import_voice(
            name="Asha", language="en-IN", clip=_CLIP, filename="take.wav", content_type="audio/wav"
        )


def test_a_failed_import_is_a_502(library) -> None:
    library.setattr(
        voices.cartesia,
        "clone_voice",
        lambda **kwargs: ProviderResponse(ok=False, error="boom", status_code=500),
    )

    with pytest.raises(ProviderError) as caught:
        voices.import_voice(
            name="Asha", language="en-IN", clip=_CLIP, filename="take.wav", content_type="audio/wav"
        )

    assert caught.value.details["status_code"] == 500


def test_a_refused_import_names_the_key_and_the_plan(library) -> None:
    """403 means either a bad key or a plan without cloning; say both."""
    library.setattr(
        voices.cartesia,
        "clone_voice",
        lambda **kwargs: ProviderResponse(ok=False, error="forbidden", status_code=403),
    )

    with pytest.raises(ProviderNotConfiguredError) as caught:
        voices.import_voice(
            name="Asha", language="en-IN", clip=_CLIP, filename="take.wav", content_type="audio/wav"
        )

    assert "CARTESIA_API_KEY" in caught.value.message
    assert "plan" in caught.value.message


# ---------------------------------------------------------------------------
# The import endpoint
# ---------------------------------------------------------------------------
def test_importing_requires_a_credential(client, library) -> None:
    response = client.post(
        f"{API}/voices",
        files={"clip": ("take.wav", _CLIP, "audio/wav")},
        data={"name": "Asha", "language": "en-IN"},
    )

    assert response.status_code == 401, response.text


def test_a_member_can_import_a_voice(client, clone, auth) -> None:
    response = client.post(
        f"{API}/voices",
        headers=auth,
        files={"clip": ("take.webm", _CLIP, "audio/webm")},
        data={"name": "Asha", "language": "en-IN"},
    )

    assert response.status_code == 201, response.text
    body = response.json()
    assert (body["name"], body["tier"], body["owned"]) == ("Asha", "premium", True)


def test_an_import_without_a_recording_is_a_422(client, auth) -> None:
    response = client.post(
        f"{API}/voices",
        headers=auth,
        data={"name": "Asha", "language": "en-IN"},
    )

    assert response.status_code == 422, response.text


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


# ---------------------------------------------------------------------------
# Premium is a native speaker, and the bands are only as long as they need to be
# ---------------------------------------------------------------------------
def _native(voice_id: str, name: str, locale: str) -> dict[str, object]:
    """An entry the provider marks as native in one of our calling languages."""
    return _entry(id=voice_id, name=name, accents=[{"locale": locale, "is_native": True}])


def test_a_native_speaker_is_premium_and_leads_with_its_own_language() -> None:
    """Native is the whole premium claim: no pro flag, no import, just the fact."""
    voice = voices._to_voice(_native("v-te", "Divya", "te-IN"))

    assert voice is not None
    assert (voice.tier, voice.owned) == ("premium", False)
    assert voice.native_languages == ["te-IN"]
    assert voice.preview_language == "te-IN"
    assert voice.sample_text == PREVIEW_LINES["te-IN"]


def test_a_voice_styled_into_a_language_stays_standard() -> None:
    """An offered accent is not a native one, which is the difference priced."""
    voice = voices._to_voice(_entry(accents=[{"locale": "hi-IN", "is_native": False}]))

    assert voice is not None
    assert (voice.tier, voice.native_languages) == ("standard", [])
    assert voice.preview_language == PREVIEW_LANGUAGE


def _band(count: int) -> list[dict[str, object]]:
    return [
        _entry(id=f"std-{index:03d}", name=f"Voice {index:03d}")
        for index in range(count)
    ]


def test_the_standard_band_is_cut_while_every_premium_voice_is_kept(library) -> None:
    """The provider publishes nearly a thousand; a picker lists the better part."""
    library.setattr(
        voices.cartesia,
        "all_voices",
        lambda: _page(_native("v-hi", "Anika", "hi-IN"), *_band(150)),
    )

    listing = voices.offered()

    assert len(listing) == STANDARD_VOICE_LIMIT + 1
    assert listing[0].name == "Anika"
    # Cut by name, not by listing order: the provider returns newest first, so
    # anything else would reshuffle the picker on every publish.
    assert [voice.name for voice in listing[1:4]] == ["Voice 000", "Voice 001", "Voice 002"]
    assert listing[-1].name == f"Voice {STANDARD_VOICE_LIMIT - 1:03d}"


def test_a_voice_the_screen_is_showing_survives_the_cut(library) -> None:
    """An employee's current voice is never trimmed away from its own picker."""
    library.setattr(voices.cartesia, "all_voices", lambda: _page(*_band(150)))

    listing = voices.offered(include=["std-149", "  "])

    assert listing[0].id == "std-149"
    assert len(listing) == STANDARD_VOICE_LIMIT + 1


# ---------------------------------------------------------------------------
# The greeting
# ---------------------------------------------------------------------------
def test_the_greeting_names_the_signed_in_person() -> None:
    text, language, _ = voices.greeting_line("Jayaveer", "en-IN")

    assert text == "Hi Jayaveer, how are you?"
    assert language == "en-IN"


def test_the_greeting_is_written_in_the_language_it_is_spoken_in() -> None:
    text, language, _ = voices.greeting_line("Jayaveer", "te-IN")

    assert language == "te-IN"
    assert text.startswith("హాయ్"), text
    assert "Jayaveer" in text


def test_a_short_language_code_names_the_same_greeting() -> None:
    _, language, _ = voices.greeting_line("Asha", "te")

    assert language == "te-IN"


def test_an_account_without_a_name_is_greeted_without_one() -> None:
    text, _, _ = voices.greeting_line("  \n ", "en-IN")

    assert text == "Hi, how are you?"


def test_a_name_is_reduced_to_what_can_be_spoken() -> None:
    """The greeting is the one place caller words reach the voice: keep it short."""
    text, _, _ = voices.greeting_line("  Asha\n<b>Rao</b>" + "x" * 60, "en-IN")

    assert text.startswith("Hi Asha b Rao b")
    assert len(text) <= len("Hi , how are you?") + 40


def test_a_greeting_is_spoken_by_a_native_of_that_language(library) -> None:
    library.setattr(
        voices.cartesia,
        "all_voices",
        lambda: _page(_entry(id="v-en", name="Skylar"), _native("v-te", "Divya", "te-IN")),
    )

    assert voices.greeting_voice("te-IN").name == "Divya"
    # With no English native in the library, the first offered voice reads it,
    # and the payload says so instead of claiming a nativeness it lacks.
    _, _, fallback = voices.greeting_line("Asha", "en-IN")
    assert (fallback.name, "en-IN" in fallback.native_languages) == ("Divya", False)


def test_a_greeting_in_a_language_the_product_does_not_speak_is_refused() -> None:
    with pytest.raises(ValidationError) as caught:
        voices.greeting_line("Asha", "fr-FR")

    assert "te-IN" in caught.value.details["languages"]


def test_the_greeting_endpoint_prints_before_it_speaks(client, library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_native("v-te", "Divya", "te-IN")))

    response = client.get(
        f"{API}/voices/greeting", params={"name": "Jayaveer", "language": "te-IN"}
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["language"] == "te-IN"
    assert body["voice_name"] == "Divya"
    assert body["native"] is True
    assert "Jayaveer" in body["text"]
    assert "audio_base64" not in body


def test_speaking_the_greeting_requires_a_credential(client, library) -> None:
    response = client.post(f"{API}/voices/greeting", json={"name": "Asha", "language": "en-IN"})

    assert response.status_code == 401, response.text


def test_a_member_hears_the_greeting_in_their_own_language(client, auth, library) -> None:
    library.setattr(voices.cartesia, "all_voices", lambda: _page(_native("v-te", "Divya", "te-IN")))
    spoken: dict[str, object] = {}

    def synthesize(text: str, *, voice_id: str, language: str, model=None) -> ProviderResponse:
        spoken.update(text=text, voice_id=voice_id, language=language)
        return ProviderResponse(
            ok=True,
            data={"audio_base64": base64.b64encode(b"RIFF").decode("ascii"), "encoding": "wav"},
            status_code=200,
        )

    library.setattr(voices.cartesia, "synthesize", synthesize)

    response = client.post(
        f"{API}/voices/greeting",
        headers=auth,
        json={"name": "Jayaveer", "language": "te-IN"},
    )

    assert response.status_code == 200, response.text
    body = response.json()
    assert body["voice_name"] == "Divya"
    assert body["audio_base64"]
    # The provider takes a language code and the sentence this service wrote.
    assert spoken["language"] == "te"
    assert spoken["voice_id"] == "v-te"
    assert spoken["text"] == body["text"]

