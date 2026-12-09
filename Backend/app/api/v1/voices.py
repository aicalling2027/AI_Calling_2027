"""The voice library, its accents, its preview samples, importing a recording and
the greeting.

Reading is deliberately unauthenticated: the dashboard picker lists the
catalogue and plays one cached sample per voice. Preview text is fixed
server-side, so this cannot be repurposed as a free text-to-speech proxy. The
greeting is composed the same way - the sentence comes from the catalogue and
only the name is interpolated - so it does not reopen what the preview closed.

Writing is not open: importing spends the workspace's own provider quota and
adds a voice to a library other people assign from, so it takes
``employees:write`` - the same permission that governs who may configure an
employee. Speaking a greeting is a single cheap provider call, so it only needs
``employees:read``.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, File, Form, Query, UploadFile, status

from app.api.deps import Principal, require_permissions
from app.core.constants import PREVIEW_LANGUAGE, Perm
from app.modules import voices
from app.schemas.voice import (
    AccentOut,
    VoiceGreeting,
    VoiceGreetingLine,
    VoiceGreetingRequest,
    VoiceOut,
    VoicePreview,
)

router = APIRouter(prefix="/voices", tags=["Voices"])

Writer = Annotated[Principal, Depends(require_permissions(Perm.EMPLOYEES_WRITE))]
Reader = Annotated[Principal, Depends(require_permissions(Perm.EMPLOYEES_READ))]


@router.get("", response_model=list[VoiceOut], summary="List the public voice catalogue")
def list_voices(
    include: Annotated[
        list[str],
        Query(
            description=(
                "Ids a screen is already showing. They are always listed, so a "
                "trimmed catalogue cannot hide an employee's current voice."
            )
        ),
    ] = [],
) -> list[VoiceOut]:
    return voices.offered(include=include[:20])


@router.get(
    "/greeting",
    response_model=VoiceGreetingLine,
    summary="The greeting a signed-in person is shown",
)
def greeting_line(
    name: str = Query(
        default="",
        max_length=80,
        description="The name to greet, as the session holds it.",
    ),
    language: str | None = Query(
        default=None,
        description="BCP-47 code to greet in; defaults to the product's preview language.",
    ),
) -> VoiceGreetingLine:
    """The sentence and the voice, before anyone presses play.

    Separate from the spoken route so a screen can print the greeting without
    paying for audio, and so the only thing an unauthenticated caller can move
    is the name inside a sentence this service wrote.
    """
    return voices.greeting_card(name, language)


@router.post(
    "/greeting",
    response_model=VoiceGreeting,
    summary="Speak the greeting a signed-in person is shown",
)
def speak_greeting(body: VoiceGreetingRequest, principal: Reader) -> VoiceGreeting:
    """Synthesise the greeting through a native voice of that language.

    ``principal`` is the permission check: the audio costs the workspace's own
    provider quota, so it is only spoken for someone allowed to hear the
    library at all.
    """
    return voices.greeting(body.name, body.language)


@router.post(
    "",
    response_model=VoiceOut,
    status_code=status.HTTP_201_CREATED,
    summary="Import a recorded voice into the workspace",
)
def import_voice(
    principal: Writer,
    clip: Annotated[
        UploadFile,
        File(
            description=(
                "The recording to clone: flac, mp3, mpeg, oga, ogg, wav or webm, up to 16 MB."
            )
        ),
    ],
    name: Annotated[str, Form(description="What the voice is called in this workspace.")],
    language: Annotated[str, Form(description="Language the recording was made in.")] = (
        PREVIEW_LANGUAGE
    ),
    tagline: Annotated[
        str,
        Form(description="A few words about the voice, up to 32 characters."),
    ] = "",
    accent: Annotated[
        str,
        Form(
            description=(
                "Accent id from GET /voices/accents that belongs to ``language``."
            )
        ),
    ] = "",
) -> VoiceOut:
    """Clone one recording into a private voice of this workspace.

    ``principal`` is the permission check, not a filter: the provider key is the
    workspace's own, so the library written to is the one that key owns.

    The upload is read with a hard cap, so a file far over the limit is refused
    with an explanation rather than buffered whole first. ``tagline`` and
    ``accent`` are the provider's own optional labels: a tagline becomes the row's
    caption, and an accent is what the provider needs before the voice can be
    localised into other accents later.
    """
    data = clip.file.read(voices.MAX_CLIP_BYTES + 1)
    return voices.import_voice(
        name=name,
        language=language,
        clip=data,
        filename=clip.filename or "",
        content_type=clip.content_type or "",
        tagline=tagline,
        accent=accent,
    )


@router.get(
    "/accents",
    response_model=list[AccentOut],
    summary="List the accents a voice can be listed with",
)
def list_accents(
    language: str | None = Query(
        default=None,
        max_length=16,
        description="ISO 639-1 code (``te``) or a BCP-47 tag (``te-IN``).",
    ),
    locale: str | None = Query(
        default=None,
        max_length=16,
        description="Exact locale, such as ``ta-IN``.",
    ),
    localizable: bool | None = Query(
        default=None,
        description=(
            "True keeps only the accents the provider can re-record a voice into."
        ),
    ),
) -> list[AccentOut]:
    """The provider's accent catalogue, cached for a day.

    A voice's own accents travel on the voice itself; this lists the vocabulary
    they are drawn from, most usefully to ask what a language offers before a
    voice is chosen rather than after.
    """
    return voices.accents(language=language, locale=locale, localizable=localizable)


@router.get(
    "/{voice_id}/preview",
    response_model=VoicePreview,
    summary="Synthesise a short sample of one voice",
)
def preview_voice(
    voice_id: str,
    language: str | None = Query(
        default=None,
        description="BCP-47 code the voice is offered in; defaults to its preview language.",
    ),
) -> VoicePreview:
    return voices.preview(voice_id, language)
