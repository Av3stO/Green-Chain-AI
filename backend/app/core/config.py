import os
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_ROOT = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_ROOT.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=(PROJECT_ROOT / ".env", BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_env: str = "development"
    app_name: str = "GreenChain AI"
    secret_key: str = "dev-only-change-me"
    access_token_minutes: int = 720
    database_url: str = (
        "sqlite:////tmp/greenchain.db"
        if os.environ.get("VERCEL")
        else f"sqlite:///{(BACKEND_ROOT / 'greenchain.db').as_posix()}"
    )
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    storage_dir: str = (
        "/tmp/greenchain-storage"
        if os.environ.get("VERCEL")
        else str(BACKEND_ROOT / "storage")
    )
    max_upload_bytes: int = 10 * 1024 * 1024
    llm_api_key: str = ""
    llm_base_url: str = "https://api.openai.com/v1"
    llm_model: str = "gpt-4o-mini"
    chat_api_key: str = ""
    chat_model: str = "gemini-3.1-flash-lite-preview"
    blockchain_mode: str = "simulated"
    blockchain_rpc_url: str = "http://127.0.0.1:8545"
    chain_id: int = 31337
    contract_address: str = ""
    issuer_private_key: str = ""
    demo_password: str = "GreenChainDemo!2026"
    seed_demo: bool = True
    public_app_url: str = "http://localhost:3000"

    @property
    def cors_origin_list(self) -> list[str]:
        return [item.strip() for item in self.cors_origins.split(",") if item.strip()]

    @property
    def is_development(self) -> bool:
        return self.app_env.lower() in {"development", "dev", "test", "testing"}

    @property
    def llm_configured(self) -> bool:
        return bool(self.llm_api_key.strip())


settings = Settings()
