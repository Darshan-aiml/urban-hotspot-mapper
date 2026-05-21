from typing import Any, Dict, List, Optional, Union
from pydantic import AnyHttpUrl, BeforeValidator, HttpUrl, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", env_ignore_empty=True, extra="ignore"
    )

    PROJECT_NAME: str = "Urban Carbon Hotspot Mapper"
    API_V1_STR: str = "/api/v1"
    
    # JWT Keys
    JWT_SECRET: str = "supersecretjwtsecretkeyshouldbechangedinproduction12345"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # Postgres
    POSTGRES_SERVER: str = "db"
    POSTGRES_PORT: int = 5432
    POSTGRES_USER: str = "postgres"
    POSTGRES_PASSWORD: str = "postgres_password_123"
    POSTGRES_DB: str = "urban_carbon_db"
    
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres_password_123@db:5432/urban_carbon_db"
    SYNC_DATABASE_URL: str = "postgresql://postgres:postgres_password_123@db:5432/urban_carbon_db"
    
    # Redis & Celery
    REDIS_URL: str = "redis://redis:6379/0"
    CELERY_BROKER_URL: str = "redis://redis:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://redis:6379/2"
    
    # Uploads
    UPLOAD_DIR: str = "/app/uploads"
    MAX_UPLOAD_SIZE_MB: int = 10

    # CORS Origins
    BACKEND_CORS_ORIGINS: List[str] = ["*"]


settings = Settings()
