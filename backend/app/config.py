import os
from typing import List
from pydantic import model_validator
from pydantic_settings import BaseSettings

_DEV_SECRET_FALLBACK = "investra-dev-only-ephemeral-secret-change-in-production"

class Settings(BaseSettings):
    PORT: int = 8000
    ENVIRONMENT: str = "development"
    SECRET_KEY: str = _DEV_SECRET_FALLBACK
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    DATABASE_URL: str = "sqlite:///./investra.db"
    STORAGE_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "uploads"))
    BACKUP_DIR: str = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "backups"))
    BACKUP_RETENTION_COUNT: int = 10
    MAX_UPLOAD_SIZE_MB: int = 50
    GEMINI_API_KEY: str = ""
    AI_MODEL_NAME: str = "gemini-1.5-pro"
    CORS_ORIGINS: str = (
        "http://localhost:8081,http://127.0.0.1:8081,"
        "http://localhost:19006,http://127.0.0.1:19006,"
        "http://localhost:3000,http://127.0.0.1:3000,"
        "app://investra.local"
    )
    CORS_ORIGIN_REGEX: str = ""

    @model_validator(mode="after")
    def validate_production_secret(self):
        env = (self.ENVIRONMENT or "development").lower()
        if env == "production" and (not self.SECRET_KEY or self.SECRET_KEY == _DEV_SECRET_FALLBACK):
            raise ValueError("SECRET_KEY must be explicitly configured via environment variable in production.")
        return self

    class Config:
        env_file = ".env"
        extra = "ignore"

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

settings = Settings()
os.makedirs(settings.STORAGE_DIR, exist_ok=True)
os.makedirs(settings.BACKUP_DIR, exist_ok=True)
