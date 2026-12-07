"""Voice catalogue schemas - the public list and its preview samples."""

from __future__ import annotations

from typing import Literal

from app.core.constants import VOICE_MODEL_LABEL
from app.schemas.common import APIModel

#: How a voice is billed. "premium" is a pro voice clone the workspace owns;
#: every voice in the public library is standard.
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
    preview_language: str
    #: The exact line the preview endpoint synthesises, so the site can print
    #: what the visitor is about to hear.
    sample_text: str
    featured: bool = False
    #: The public name of the model the voice is synthesised with.
    model: str = VOICE_MODEL_LABEL
    tier: VoiceTier = "standard"


class VoicePreview(APIModel):
    """A short synthesised sample for one voice."""

    voice_id: str
    language: str
    audio_base64: str
    encoding: str = "wav"
    simulated: bool = False
