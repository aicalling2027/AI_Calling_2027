"""Cartesia adapter: the voice library, and one short line of speech.

The product no longer ships a speaker table of its own. Every voice an employee
can be given is a Cartesia voice, listed from ``GET /voices`` and synthesised
from ``POST /tts/bytes``; the ids are the provider's own, so nothing has to be
translated between what is stored and what is spoken.

Two conventions matter here. Every request carries the ``Cartesia-Version``
header - the API refuses one without it - and a rejected key is a configuration
problem (503), not an outage (502), so the two never collapse into one message.
"""

from __future__ import annotations

import base64
from typing import Any

from app.core.config import settings
from app.core.exceptions import ProviderError, ProviderNotConfiguredError
from app.integrations import ProviderResponse, request_bytes, request_json, sanitize

PROVIDER = "cartesia"

#: The provider rejects an unauthenticated request with 401; 403 is accepted too
#: because a key without library access is answered the same way. Both mean
#: "fix the credential", which is what the operator has to do either way.
AUTH_STATUS = frozenset({401, 403})

#: One page of the library is 100 voices, the provider's maximum.
PAGE_SIZE = 100

#: How many pages a single listing walks before it stops. The public library is
#: around a thousand voices today; the cap only exists so a pagination bug can
#: never turn one request into an unbounded crawl.
MAX_PAGES = 20


def configured() -> bool:
    return settings.enabled(settings.cartesia_api_key)


def _headers(*, json_content: bool = True) -> dict[str, str]:
    """Auth every call needs, plus the JSON content type those calls send.

    An upload must not set it: ``multipart/form-data`` carries a boundary that
    only the encoder knows, and a fixed header would contradict the body.
    """
    headers = {
        "Authorization": f"Bearer {settings.cartesia_api_key}",
        "Cartesia-Version": settings.cartesia_version,
    }
    if json_content:
        headers["Content-Type"] = "application/json"
    return headers


def auth_failed(result: ProviderResponse) -> bool:
    """True when the response is a credential rejection, not an outage."""
    return not result.ok and result.status_code in AUTH_STATUS


def auth_failure_message() -> str:
    """Operator-facing sentence: names the setting, never the value."""
    return (
        "Cartesia rejected the API key, so the request was refused. Replace "
        "CARTESIA_API_KEY with a key from the Cartesia dashboard, then try again."
    )


def raise_for_failure(
    result: ProviderResponse, *, action: str, forbidden_hint: str | None = None
) -> None:
    """Turn a failed call into the right API error.

    ``result.error`` is already sanitised by the transport, so nothing
    credential-shaped can reach the response. ``forbidden_hint`` replaces the
    credential message on a 403 for calls where 403 also means a plan that does
    not include the feature - there the operator has two things to check.
    """
    if result.ok:
        return
    if auth_failed(result):
        message = auth_failure_message()
        if forbidden_hint and result.status_code == 403:
            message = forbidden_hint
        raise ProviderNotConfiguredError(
            message,
            details={"provider": PROVIDER, "status_code": result.status_code},
        )
    raise ProviderError(
        f"The voice service could not {action}.",
        details={
            "provider": PROVIDER,
            "status_code": result.status_code,
            "error": sanitize(result.error),
        },
    )


def _url(path: str) -> str:
    return f"{settings.cartesia_base_url.rstrip('/')}/{path.lstrip('/')}"


def list_page(*, starting_after: str | None = None, limit: int = PAGE_SIZE) -> ProviderResponse:
    """One page of the library, newest cursor first.

    ``expand[]=preview_file_url`` is deliberately not requested: the API only
    fills that URL when asked, and the fetch behind it is not usable from this
    service. Previews are synthesised instead, so the extra field would only add
    bytes nobody reads.
    """
    params: dict[str, Any] = {"limit": max(1, min(limit, PAGE_SIZE))}
    if starting_after:
        params["starting_after"] = starting_after
    return request_json(
        "GET",
        _url("/voices"),
        provider=PROVIDER,
        headers=_headers(),
        params=params,
        timeout=float(settings.cartesia_timeout_seconds),
    )


def all_voices() -> ProviderResponse:
    """Every voice the key can see, in the order the provider lists them.

    A failure on any page fails the listing: a partial library would silently
    drop voices a caller then cannot select, which is worse than an error the
    operator can see and retry.
    """
    if not configured():
        return ProviderResponse(
            ok=False,
            error="Cartesia is not configured on this deployment.",
            status_code=None,
        )

    voices: list[dict[str, Any]] = []
    cursor: str | None = None
    for _ in range(MAX_PAGES):
        page = list_page(starting_after=cursor)
        if not page.ok:
            return page

        items = page.data.get("data")
        if isinstance(items, list):
            voices.extend(item for item in items if isinstance(item, dict))

        cursor = page.data.get("next_page") if page.data.get("has_more") else None
        if not isinstance(cursor, str) or not cursor:
            break

    return ProviderResponse(ok=True, data={"items": voices}, latency_ms=0)


def clone_voice(
    *,
    name: str,
    language: str,
    clip: bytes,
    filename: str,
    content_type: str,
) -> ProviderResponse:
    """Create a voice in this workspace from one recorded clip.

    ``language`` is an ISO 639-1 code (see :func:`iso_language`) and ``access``
    is pinned to ``private``: an imported voice belongs to the workspace that
    recorded it, never to the public library other tenants read.

    Never retried. A clone is not idempotent - a second attempt after a slow
    response would create a second copy of the same voice with a new id, which
    nothing in this product would ever clean up.
    """
    if not configured():
        return ProviderResponse(
            ok=False,
            error="Cartesia is not configured on this deployment.",
            status_code=None,
        )

    return request_json(
        "POST",
        _url("/voices/clone"),
        provider=PROVIDER,
        headers=_headers(json_content=False),
        data={"name": name, "language": language, "access": "private"},
        files={"clip": (filename, clip, content_type)},
        # One upload and one model run: more room than a listing, still bounded.
        timeout=float(settings.cartesia_timeout_seconds) * 2,
        retries=0,
    )


def synthesize(
    text: str,
    *,
    voice_id: str,
    language: str,
    model: str | None = None,
) -> ProviderResponse:
    """Speak one short line and return it as base64 WAV.

    ``language`` is the ISO 639-1 code the line is written in, not the full
    BCP-47 tag this codebase stores elsewhere; see :func:`iso_language`.
    """
    if not configured():
        return ProviderResponse(
            ok=False,
            error="Cartesia is not configured on this deployment.",
            status_code=None,
        )

    body = {
        "model_id": model or settings.cartesia_tts_model,
        "transcript": text,
        # The voice travels as an object: ``mode`` states which identifier the
        # ``id`` field carries, so a clone and a library voice look different.
        "voice": {"mode": "id", "id": voice_id},
        "language": language,
        "output_format": {
            "container": "wav",
            "encoding": "pcm_s16le",
            "sample_rate": 22050,
        },
    }
    result = request_bytes(
        "POST",
        _url("/tts/bytes"),
        provider=PROVIDER,
        headers=_headers(),
        json_body=body,
        timeout=float(settings.cartesia_timeout_seconds),
    )
    if not result.ok:
        return result

    audio = result.data.get("content")
    if not isinstance(audio, bytes) or not audio:
        return ProviderResponse(
            ok=False,
            error="The voice service accepted the request but returned no audio.",
            status_code=result.status_code,
            latency_ms=result.latency_ms,
        )

    return ProviderResponse(
        ok=True,
        data={
            "audio_base64": base64.b64encode(audio).decode("ascii"),
            "encoding": "wav",
            "content_type": result.data.get("content_type", ""),
        },
        status_code=result.status_code,
        latency_ms=result.latency_ms,
    )


def iso_language(code: str) -> str:
    """``en-IN`` -> ``en``: the language tag the speech endpoint takes.

    The voices are multilingual, so the region is the accent the voice speaks
    with, not something the endpoint has to be told separately.
    """
    return code.split("-")[0].strip().lower()
