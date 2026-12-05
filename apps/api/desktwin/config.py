import base64
import hashlib

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey
from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

_LOCAL_DB = "postgresql+asyncpg://{role}:change-me@127.0.0.1:5433/desktwin"


def _dev_seed(name: str) -> bytes:
    return hashlib.sha256(f"desktwin-dev-only:{name}".encode()).digest()


class Settings(BaseSettings):
    # Real env vars win over files. Native dev reads the root .env, then apps/api/.env.local
    # (localhost overrides). In Docker neither file exists inside the image; compose injects env.
    model_config = SettingsConfigDict(env_file=("../../.env", ".env.local"), extra="ignore")

    app_env: str = "local"
    app_base_url: str = "http://localhost"

    migrations_database_url: str = _LOCAL_DB.format(role="desktwin_owner")
    database_url: str = _LOCAL_DB.format(role="app_rw")
    worker_database_url: str = _LOCAL_DB.format(role="worker_rw")
    database_url_agent_ro: str = _LOCAL_DB.format(role="agent_ro")
    redis_url: str = "redis://127.0.0.1:6379/0"
    arq_redis_url: str = "redis://127.0.0.1:6379/1"

    jwt_private_key: str = ""
    jwt_public_key: str = ""
    token_encryption_key: str = ""

    google_client_id: str = ""
    google_client_secret: str = ""
    calendar_provider: str = "mock"

    openrouter_api_key: str = ""
    openrouter_base_url: str = "https://openrouter.ai/api/v1"
    model_router: str = "meta/muse-ember"
    model_agent: str = "openai/gpt-6.2-sol"
    model_agent_fallbacks: str = ""
    model_nudge: str = "meta/muse-ember"
    model_nudge_fallbacks: str = ""
    model_insight: str = "meta/muse-glimmer-30b"
    model_insight_fallbacks: str = "openai/gpt-6.2-sol"
    model_judge: str = "google/gemini-4-neon"
    llm_require_zdr: bool = True
    llm_daily_budget_usd: float = 20.0

    k_anonymity_min: int = 5

    @model_validator(mode="after")
    def _secrets(self) -> "Settings":
        if self.k_anonymity_min < 5:
            raise ValueError("K_ANONYMITY_MIN cannot be below 5")
        missing = not (self.jwt_private_key and self.jwt_public_key and self.token_encryption_key)
        if missing and self.app_env != "local":
            raise ValueError("JWT_PRIVATE_KEY, JWT_PUBLIC_KEY and TOKEN_ENCRYPTION_KEY are required outside local")
        if not self.token_encryption_key:
            # Deterministic so api and worker agree; insecure by design, local only.
            self.token_encryption_key = base64.urlsafe_b64encode(_dev_seed("fernet")).decode()
        if not self.jwt_private_key:
            key = Ed25519PrivateKey.from_private_bytes(_dev_seed("jwt"))
            self.jwt_private_key = key.private_bytes(
                serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
            ).decode()
            self.jwt_public_key = (
                key.public_key()
                .public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
                .decode()
            )
        return self


settings = Settings()
