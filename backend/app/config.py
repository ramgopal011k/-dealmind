from pathlib import Path

from pydantic import HttpUrl, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=BACKEND_DIR / ".env", env_ignore_empty=True, extra="ignore"
    )

    cors_origins: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:5173,http://127.0.0.1:5173"
    )
    supabase_url: HttpUrl | None = None
    supabase_anon_key: SecretStr | None = None
    supabase_db_url: SecretStr | None = None
    sqlite_path: Path = Path("dealmind.sqlite3")
    groq_api_key: SecretStr | None = None
    groq_model: str = "openai/gpt-oss-20b"
    groq_timeout_seconds: float = 30.0
    groq_max_retries: int = 2
    hindsight_api_url: HttpUrl = HttpUrl("https://api.hindsight.ai")
    hindsight_api_key: SecretStr | None = None
    # Optional shared secret. When set, every /api route except /api/health
    # requires the `X-API-Key` header. Leave unset for local development.
    api_key: SecretStr | None = None
    # Sliding one-minute window per client address. 0 disables the limiter.
    rate_limit_per_minute: int = 240

    @property
    def allowed_origins(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
