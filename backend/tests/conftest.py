"""Each test gets a copy of a freshly migrated database, with the date fixed."""

from __future__ import annotations

import shutil
from datetime import date
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from accountable import db

TODAY = date(2026, 12, 11)


@pytest.fixture(scope="session")
def migrated_db(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """One migrated, empty database, made once and copied for each test."""
    path = tmp_path_factory.mktemp("template") / "accountable.db"
    engine = db.make_engine(path)
    db.migrate(engine)
    with engine.connect() as conn:
        conn.exec_driver_sql("PRAGMA wal_checkpoint(TRUNCATE)")
    engine.dispose()
    return path


@pytest.fixture
def today(monkeypatch: pytest.MonkeyPatch) -> date:
    monkeypatch.setenv("ACCOUNTABLE_TODAY", TODAY.isoformat())
    return TODAY


@pytest.fixture
def db_path(tmp_path: Path, migrated_db: Path, monkeypatch: pytest.MonkeyPatch, today: date) -> Path:
    path = tmp_path / "accountable.db"
    shutil.copy(migrated_db, path)
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    return path


@pytest.fixture
def engine(db_path: Path):
    engine = db.make_engine(db_path)
    yield engine
    engine.dispose()


@pytest.fixture
def client(db_path: Path):
    from accountable.app import create_app

    with TestClient(create_app()) as test_client:
        yield test_client


class Api:
    """Makes records through the API, failing the test if the API refuses."""

    def __init__(self, client: TestClient):
        self.client = client

    def _post(self, path: str, body: dict) -> dict:
        response = self.client.post(path, json=body)
        assert response.status_code == 201, response.text
        return response.json()

    def organization(self, name: str = "Northwind Supply", **fields) -> dict:
        return self._post("/api/organizations", {"name": name, **fields})

    def contact(self, name: str = "Maria Chen", **fields) -> dict:
        return self._post("/api/contacts", {"name": name, **fields})

    def deal(self, name: str = "Fleet tracking rollout", value: int = 10_000, **fields) -> dict:
        return self._post("/api/deals", {"name": name, "value": value, **fields})

    def activity(self, description: str = "Called about the order", type: str = "call", **fields) -> dict:
        return self._post("/api/activities", {"type": type, "description": description, **fields})

    def get(self, path: str, **params) -> dict:
        response = self.client.get(path, params=params)
        assert response.status_code == 200, response.text
        return response.json()

    def patch(self, path: str, body: dict) -> dict:
        response = self.client.patch(path, json=body)
        assert response.status_code == 200, response.text
        return response.json()


@pytest.fixture
def api(client: TestClient) -> Api:
    return Api(client)
