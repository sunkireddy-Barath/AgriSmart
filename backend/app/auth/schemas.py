import re
from typing import Annotated

from pydantic import AfterValidator, BaseModel, EmailStr, Field

from app.core.language import Language

_INDIAN_MOBILE = re.compile(r"^[6-9]\d{9}$")


def normalize_indian_mobile(raw: str) -> str:
    """Accept '98765 43210', '+91-9876543210', '09876543210' and return '+919876543210'."""
    digits = re.sub(r"\D", "", raw)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]
    if not _INDIAN_MOBILE.match(digits):
        raise ValueError("Enter a valid 10-digit Indian mobile number")
    return f"+91{digits}"


PhoneNumber = Annotated[str, AfterValidator(normalize_indian_mobile)]


class OtpRequest(BaseModel):
    phone: PhoneNumber


class OtpRequested(BaseModel):
    expires_in: int
    dev_otp: str | None = Field(None, description="Only populated in development")


class FarmerLogin(BaseModel):
    phone: PhoneNumber
    otp: str = Field(pattern=r"^\d{6}$")
    language: Language = Language.ENGLISH


class AdminLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str = Field(min_length=20, max_length=200)


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    role: str
    is_new_user: bool = False
