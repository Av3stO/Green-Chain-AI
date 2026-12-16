from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.v1 import router
from app.core.config import settings
from app.core.database import Base, SessionLocal, engine
from app.seed import seed_demo


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Safe column migration for existing SQLite databases
    with engine.connect() as conn:
        migrations = [
            ("users", "preferred_language", "VARCHAR(8) DEFAULT 'en'"),
            ("users", "email_verified", "BOOLEAN DEFAULT 1"),
            ("users", "reset_token_hash", "VARCHAR(128) DEFAULT ''"),
            ("users", "reset_expires_at", "DATETIME"),
            ("users", "profile_meta", "TEXT DEFAULT '{}'"),
            ("eco_rules", "category", "VARCHAR(64) DEFAULT 'Sustainability'"),
            ("eco_rules", "max_per_period", "INTEGER DEFAULT 0"),
            ("eco_rules", "eligibility_condition", "VARCHAR(240) DEFAULT ''"),
            ("eco_utilities", "eligibility_requirement", "VARCHAR(240) DEFAULT 'Verified SME'"),
            ("eco_utilities", "stock_remaining", "INTEGER DEFAULT 50"),
        ]
        for table, col, col_def in migrations:
            cols = [row[1] for row in conn.exec_driver_sql(f"PRAGMA table_info({table})").fetchall()]
            if cols and col not in cols:
                conn.exec_driver_sql(f"ALTER TABLE {table} ADD COLUMN {col} {col_def}")
                conn.commit()
    Path(settings.storage_dir).mkdir(parents=True, exist_ok=True)
    if settings.seed_demo and settings.app_env.lower() in {"development", "dev"}:
        db = SessionLocal()
        try:
            seed_demo(db)
            db.commit()
        finally:
            db.close()
    yield


app = FastAPI(title="GreenChain AI", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)


@app.exception_handler(Exception)
async def unhandled(_request: Request, _exc: Exception) -> JSONResponse:
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong. Retry the action. If it continues, check the server log."},
    )
