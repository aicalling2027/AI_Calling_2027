"""Voice catalogue schemas - the public list and its preview samples."""

from __future__ import annotations

from typing import Literal

from app.core.constants import VOICE_MODEL_LABEL
from app.schemas.common import APIModel

#: How a voice is billed. "premium" is a voice the workspace owns - an
#: imported clone, or one the provider sells as a pro voice - or one that
#: speaks one of this product's calling languages as a native. Everything else
#: is standard.
VoiceTier = Literal["premium", "standard"]


class VoiceLanguage(APIModel):
    """One language a voice is offered in."""

    code: str
    label: str


class VoiceOut(APIModel):
    """A single library entry as the site and the picker render it."""

    id: str
    #: The voice's own name (``Skylar``). The provider publishes nothing
    #: shorter, so it is what a card prints.
    name: str
    gender: str
    #: The provider's one-line descriptor, if it publishes one.
    personality: str
    use_case: str
    languages: list[VoiceLanguage]
    #: The languages the provider says this voice speaks as a native, in the
    #: order the product offers them. A voice can be offered in every language
    #: and be native in none, which is the difference the premium band prices.
    native_languages: list[str] = []
    preview_language: str
    #: The exact line the preview endpoint synthesises, so the site can print
    #: what the visitor is about to hear.
    sample_text: str
    featured: bool = False
    #: The public name of the model the voice is synthesised with.
    model: str = VOICE_MODEL_LABEL
    tier: VoiceTier = "standard"
    #: True when this workspace owns the voice - it was imported here, so it is
    #: listed under the picker's own voices rather than in the shared library.
    owned: bool = False


class VoicePreview(APIModel):
    """A short synthesised sample for one voice."""

    voice_id: str
    language: str
    audio_base64: str
    encoding: str = "wav"
    simulated: bool = False


class VoiceGreeting(APIModel):
    """The greeting the dashboard speaks, and the voice that speaks it."""

    language: str
    text: str
    voice_id: str
    voice_name: str
    #: True when the voice is a native of ``language``. Every calling language
    #: has natives in the library, so False is the rare fallback and the screen
    #: says so rather than claiming a nativeness the provider never stated.
    native: bool = False
    audio_base64: str
    encoding: str = "wav"


class VoiceGreetingLine(APIModel):
    """The same greeting before it is spoken, so a screen can print it."""

    language: str
    text: str
    voice_id: str
    voice_name: str
    native: bool = False


class VoiceGreetingRequest(APIModel):
    """Who is being greeted, and in which language."""

    name: str = ""
    language: str | None = None
