from typing import Annotated
from uuid import UUID

import httpx
from fastapi import Depends, HTTPException, Request

from .config import Settings


def create_auth_client() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=5.0)


async def get_current_user_id(request: Request) -> str:
    authorization = request.headers.get("authorization", "")
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        raise HTTPException(status_code=401, detail="Missing or invalid bearer token")

    settings: Settings = request.app.state.settings
    if settings.supabase_url is None or settings.supabase_anon_key is None:
        raise HTTPException(status_code=503, detail="Supabase authentication is not configured")

    url = f"{str(settings.supabase_url).rstrip('/')}/auth/v1/user"
    headers = {
        "apikey": settings.supabase_anon_key.get_secret_value(),
        "Authorization": f"Bearer {token.strip()}",
    }
    try:
        async with create_auth_client() as client:
            response = await client.get(url, headers=headers)
    except httpx.RequestError as error:
        raise HTTPException(
            status_code=503, detail="Supabase authentication provider unavailable"
        ) from error

    if response.status_code in {401, 403, 400}:
        raise HTTPException(status_code=401, detail="Invalid or expired bearer token")
    if response.status_code != 200:
        raise HTTPException(status_code=503, detail="Supabase authentication provider unavailable")
    try:
        user_id = UUID(response.json()["id"])
    except (ValueError, KeyError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid Supabase user response") from None
    return str(user_id)


CurrentUserId = Annotated[str, Depends(get_current_user_id)]
