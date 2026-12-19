import logging
import os
import time
from collections import deque
from contextlib import asynccontextmanager
from secrets import compare_digest

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy.exc import SQLAlchemyError
from starlette.middleware.base import BaseHTTPMiddleware

from .config import Settings
from .database import Database
from .routes import ai, dashboard, deals, intelligence, interactions, tasks
from .services.llm_service import AIUnavailable, InvalidAIResponse, LLMService
from .services.memory_service import MemoryService


logger = logging.getLogger(__name__)


def _validate_vercel_configuration(settings: Settings) -> None:
    if os.getenv("VERCEL") != "1":
        return

    required = {
        "SUPABASE_URL": settings.supabase_url,
        "SUPABASE_ANON_KEY": settings.supabase_anon_key,
        "SUPABASE_DB_URL": settings.supabase_db_url,
    }
    missing = [name for name, value in required.items() if value is None]
    if missing:
        raise RuntimeError(
            "Vercel deployments require configured Supabase Auth and durable Postgres: "
            + ", ".join(missing)
        )


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault(
            "Permissions-Policy", "camera=(), microphone=(), geolocation=()"
        )
        return response


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or Settings()

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        _validate_vercel_configuration(settings)
        app.state.settings = settings
        database = Database(settings)
        try:
            database.initialize()
            app.state.database = database
            app.state.llm = LLMService(settings)
            try:
                app.state.memory = MemoryService(settings)
                try:
                    yield
                finally:
                    await app.state.memory.close()
            finally:
                app.state.llm.close()
        finally:
            database.engine.dispose()

    api = FastAPI(title="DealMind API", lifespan=lifespan)

    # Per-address sliding window rate limit (in-process; suitable for a single
    # instance, swap for Redis when scaling horizontally).
    windows: dict[str, deque[float]] = {}

    async def guard(request: Request, call_next):
        path = request.url.path
        protected = request.method != "OPTIONS" and path.startswith("/api") and path != "/api/health"
        if protected:
            if settings.api_key is not None:
                supplied = request.headers.get("x-api-key", "")
                if not compare_digest(supplied, settings.api_key.get_secret_value()):
                    return JSONResponse(status_code=401, content={"detail": "Invalid or missing API key"})
            limit = settings.rate_limit_per_minute
            if limit > 0:
                now = time.monotonic()
                client = request.client.host if request.client else "unknown"
                bucket = windows.setdefault(client, deque())
                while bucket and now - bucket[0] >= 60:
                    bucket.popleft()
                if len(bucket) >= limit:
                    retry_after = max(1, int(60 - (now - bucket[0])) + 1)
                    return JSONResponse(
                        status_code=429,
                        content={"detail": "Too many requests. Please slow down."},
                        headers={"Retry-After": str(retry_after)},
                    )
                bucket.append(now)
        return await call_next(request)

    api.add_middleware(BaseHTTPMiddleware, dispatch=guard)
    api.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Content-Type", "Accept", "X-API-Key", "Authorization", "apikey"],
    )
    api.add_middleware(SecurityHeadersMiddleware)
    api.include_router(deals.router, prefix="/api")
    api.include_router(interactions.router, prefix="/api")
    api.include_router(ai.router, prefix="/api")
    api.include_router(dashboard.router, prefix="/api")
    api.include_router(intelligence.router, prefix="/api")
    api.include_router(tasks.router, prefix="/api")

    @api.get("/api/health", tags=["health"])
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "DealMind API"}

    @api.exception_handler(SQLAlchemyError)
    async def database_error(_request: Request, error: SQLAlchemyError) -> JSONResponse:
        logger.error("Database request failed (%s)", type(error).__name__)
        return JSONResponse(status_code=503, content={"detail": "Database unavailable"})

    @api.exception_handler(AIUnavailable)
    async def ai_unavailable(_request: Request, error: AIUnavailable) -> JSONResponse:
        return JSONResponse(status_code=503, content={"detail": str(error)})

    @api.exception_handler(InvalidAIResponse)
    async def invalid_ai_response(_request: Request, _error: InvalidAIResponse) -> JSONResponse:
        return JSONResponse(status_code=502, content={"detail": "AI returned invalid evidence"})

    return api


app = create_app()
