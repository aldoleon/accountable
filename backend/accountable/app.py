"""The FastAPI app: each feature's router under /api, the health check and the error handlers."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from accountable import activities, config, contacts, dashboard, db, deals, organizations, pipeline
from accountable.fields import FieldErrors


def _field_message(error: dict) -> str:
    if error.get("type") == "value_error":
        return str(error["ctx"]["error"])
    return error.get("msg", "Check this value")


def create_app() -> FastAPI:
    engine = db.make_engine(config.db_path())

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        db.start(engine)
        yield
        engine.dispose()

    app = FastAPI(title="Accountable", lifespan=lifespan)
    app.state.engine = engine

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        errors: dict[str, str] = {}
        for error in exc.errors():
            names = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
            field = names[-1] if names else "request"
            errors.setdefault(field, _field_message(error))
        return JSONResponse(status_code=422, content={"errors": errors})

    @app.exception_handler(FieldErrors)
    async def _field_errors(_request: Request, exc: FieldErrors) -> JSONResponse:
        return JSONResponse(status_code=422, content={"errors": exc.errors})

    for feature in (dashboard, organizations, contacts, deals, pipeline, activities):
        app.include_router(feature.router)

    @app.get("/api/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    return app
