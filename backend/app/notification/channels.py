"""Outbound delivery channels behind small interfaces, so providers can be swapped."""

import logging
from typing import Protocol

from app.core.config import get_settings
from app.core.http import get_http_client

logger = logging.getLogger(__name__)


class DeliveryError(Exception):
    pass


class SmsSender(Protocol):
    async def send(self, phone: str, text: str) -> None: ...


class ConsoleSmsSender:
    """Development sender: writes the message to the log instead of sending it.

    Replace with an Indian SMS gateway adapter (DLT-registered templates are mandatory
    for commercial SMS in India) before production.
    """

    async def send(self, phone: str, text: str) -> None:
        logger.info("sms_outbound", extra={"to": phone[-4:].rjust(len(phone), "*"), "text": text})


class ExpoPushSender:
    """Expo push service — free, no server key needed for Expo-managed tokens."""

    async def send(self, token: str, title: str, body: str, data: dict | None = None) -> None:
        response = await get_http_client().post(
            get_settings().expo_push_url,
            json={
                "to": token,
                "title": title,
                "body": body,
                "data": data or {},
                "sound": "default",
            },
        )
        if response.status_code >= 400:
            raise DeliveryError(f"expo push http {response.status_code}")
        ticket = response.json().get("data", {})
        if ticket.get("status") == "error":
            raise DeliveryError(ticket.get("message", "expo push error")[:300])


class TwilioSmsSender:
    """Twilio Programmable Messaging. Indian carriers require a DLT-registered sender and
    template; Twilio's regulatory bundle for India covers that registration."""

    async def send(self, phone: str, text: str) -> None:
        settings = get_settings()
        sender = (
            {"MessagingServiceSid": settings.twilio_messaging_service_sid}
            if settings.twilio_messaging_service_sid
            else {"From": settings.twilio_phone_number}
        )
        try:
            response = await get_http_client().post(
                f"https://api.twilio.com/2010-04-01/Accounts/{settings.twilio_account_sid}"
                "/Messages.json",
                data={"To": phone, "Body": text, **sender},
                auth=(settings.twilio_account_sid, settings.twilio_auth_token.get_secret_value()),
                timeout=15,
            )
        except Exception as exc:
            raise DeliveryError(f"twilio sms transport error: {type(exc).__name__}") from exc
        if response.status_code >= 400:
            # Twilio's error body names the problem (e.g. 21211 invalid number) — never the text.
            code = response.json().get("code") if response.content else None
            raise DeliveryError(f"twilio sms http {response.status_code} code {code}")


def get_sms_sender() -> SmsSender:
    return TwilioSmsSender() if get_settings().sms_provider == "twilio" else ConsoleSmsSender()


def get_push_sender() -> ExpoPushSender:
    return ExpoPushSender()
