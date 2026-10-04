"""Supported languages — the single place to add a new one.

Adding a language means: a member here, a backend template file in
`app/assistant/locales/`, a lexicon in `app/assistant/lexicons/`, and the app's
`locales/<code>.json`. No business logic changes.
"""

from enum import StrEnum


class Language(StrEnum):
    ENGLISH = "en"
    TAMIL = "ta"
    HINDI = "hi"
    TELUGU = "te"
    KANNADA = "kn"
    MARATHI = "mr"
    BENGALI = "bn"
    GUJARATI = "gu"
    MALAYALAM = "ml"
    PUNJABI = "pa"
    ODIA = "or"

    @property
    def native_name(self) -> str:
        return _NATIVE_NAMES[self]


_NATIVE_NAMES = {
    Language.ENGLISH: "English",
    Language.TAMIL: "தமிழ்",
    Language.HINDI: "हिन्दी",
    Language.TELUGU: "తెలుగు",
    Language.KANNADA: "ಕನ್ನಡ",
    Language.MARATHI: "मराठी",
    Language.BENGALI: "বাংলা",
    Language.GUJARATI: "ગુજરાતી",
    Language.MALAYALAM: "മലയാളം",
    Language.PUNJABI: "ਪੰਜਾਬੀ",
    Language.ODIA: "ଓଡ଼ିଆ",
}

DEFAULT_LANGUAGE = Language.ENGLISH


def localized(value: dict[str, str] | None, language: Language) -> str:
    """Pick a language from a `{"en": ..., "ta": ...}` map, falling back to English."""
    if not value:
        return ""
    # Never fall back to a third language: a Tamil farmer should get English, not Hindi.
    return value.get(language.value) or value.get(DEFAULT_LANGUAGE.value) or ""
