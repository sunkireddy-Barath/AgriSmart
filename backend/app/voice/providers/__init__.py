from functools import lru_cache

from app.core.config import get_settings
from app.voice.providers.base import (
    DEFAULT_STYLE,
    SynthesizedSpeech,
    VoiceCapabilities,
    VoiceGender,
    VoiceOption,
    VoiceProvider,
    VoiceStyle,
)


@lru_cache
def get_voice_provider() -> VoiceProvider:
    """The configured provider, created once per process. Add new adapters here."""
    choice = get_settings().voice_provider
    if choice == "sarvam":
        from app.voice.providers.sarvam import SarvamProvider

        return SarvamProvider()
    if choice == "bhashini":
        from app.voice.providers.bhashini import BhashiniProvider

        return BhashiniProvider()
    if choice == "local":
        from app.voice.providers.local import LocalModelProvider

        return LocalModelProvider()
    from app.voice.providers.local import NullVoiceProvider

    return NullVoiceProvider()


__all__ = [
    "DEFAULT_STYLE",
    "SynthesizedSpeech",
    "VoiceCapabilities",
    "VoiceGender",
    "VoiceOption",
    "VoiceProvider",
    "VoiceStyle",
    "get_voice_provider",
]
