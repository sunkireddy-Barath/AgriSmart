from typing import Annotated

from fastapi import APIRouter, Depends, Header, Request, status

from app.admin.audit import record_audit
from app.auth import service
from app.auth.dependencies import DbSession
from app.auth.schemas import (
    AdminLogin,
    FarmerLogin,
    LoginMethods,
    OtpRequest,
    OtpRequested,
    RefreshRequest,
    TokenPair,
)
from app.core.config import get_settings
from app.core.rate_limit import rate_limit

router = APIRouter(prefix="/auth", tags=["auth"])

UserAgent = Annotated[str | None, Header()]


@router.get("/methods")
async def methods() -> LoginMethods:
    """Which sign-in methods this server offers, so the app only shows ones that work."""
    return LoginMethods(**service.login_methods())


@router.post("/otp", dependencies=[Depends(rate_limit("otp", 10))])
async def request_otp(body: OtpRequest, session: DbSession) -> OtpRequested:
    issued = await service.request_otp(session, body.identifier, body.via)
    settings = get_settings()
    dev_otp = issued.code if settings.environment == "development" or settings.demo_login else None
    return OtpRequested(expires_in=issued.expires_in, dev_otp=dev_otp)


@router.post("/login", dependencies=[Depends(rate_limit("login", 10))])
async def login(body: FarmerLogin, session: DbSession, user_agent: UserAgent = None) -> TokenPair:
    return await service.login_farmer(
        session, body.identifier, body.otp, body.language, user_agent, body.via
    )


@router.post("/admin/login", dependencies=[Depends(rate_limit("admin_login", 5))])
async def admin_login(
    body: AdminLogin, session: DbSession, request: Request, user_agent: UserAgent = None
) -> TokenPair:
    tokens = await service.login_admin(session, body.email, body.password, user_agent)
    record_audit(
        session,
        actor_user_id=None,
        action="admin.login",
        entity="user",
        details={"email": body.email},
        request=request,
    )
    await session.commit()
    return tokens


@router.post("/refresh", dependencies=[Depends(rate_limit("refresh", 30))])
async def refresh(
    body: RefreshRequest, session: DbSession, user_agent: UserAgent = None
) -> TokenPair:
    return await service.refresh(session, body.refresh_token, user_agent)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(body: RefreshRequest, session: DbSession) -> None:
    await service.logout(session, body.refresh_token)
