"""API timings with 3,000 records in each table (spec 1.8), timed inside pytest without a browser."""

import shutil
import time

import pytest
from accountable import contacts, db, deals, organizations, seed
from fastapi.testclient import TestClient

BUDGET_MS = 150
BULK = 3000


@pytest.fixture(scope="module")
def bulk_db(tmp_path_factory, migrated_db):
    path = tmp_path_factory.mktemp("speed") / "accountable.db"
    shutil.copy(migrated_db, path)
    engine = db.make_engine(path)
    seed.reset(engine, bulk=BULK)
    engine.dispose()
    return path


@pytest.fixture
def fast_client(bulk_db, monkeypatch, today):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(bulk_db))
    from accountable.app import create_app

    with TestClient(create_app()) as client:
        yield client


def timed(client, path, params=None) -> float:
    """The fastest of 5 answers, in milliseconds, after one to warm up.

    A busy computer stalls some answers, which once pushed the median over the budget. A slow query slows them all.
    """
    client.get(path, params=params)
    runs = []
    for _ in range(5):
        start = time.perf_counter()
        response = client.get(path, params=params)
        runs.append((time.perf_counter() - start) * 1000)
        assert response.status_code == 200, response.text
    return min(runs)


LISTS = [
    ("/api/organizations", list(organizations.SORTS)),
    ("/api/contacts", list(contacts.SORTS)),
    ("/api/deals", list(deals.SORTS)),
]


@pytest.mark.parametrize("path, sorts", LISTS, ids=[p for p, _ in LISTS])
def test_a_table_page_a_search_and_each_sort_answer_in_under_150_ms(fast_client, path, sorts):
    assert fast_client.get(path).json()["total"] > BULK
    slow = {}
    for label, params in [("page 1", None), ("page 40", {"page": 40}), ("search", {"q": "an"})] + [
        (f"sort {s} {d}", {"sort": s, "dir": d}) for s in sorts for d in ("asc", "desc")
    ]:
        ms = timed(fast_client, path, params)
        if ms >= BUDGET_MS:
            slow[label] = round(ms)
    assert slow == {}, f"over {BUDGET_MS} ms: {slow}"


def test_pipeline_and_dashboard_are_timed_and_reported(fast_client, capsys):
    columns = fast_client.get("/api/pipeline").json()["columns"]
    cards = sum(c["count"] for c in columns)
    pipeline_ms = timed(fast_client, "/api/pipeline")
    dashboard_ms = timed(fast_client, "/api/dashboard")
    with capsys.disabled():
        print(f"\n  pipeline ({cards} cards): {pipeline_ms:.0f} ms, dashboard: {dashboard_ms:.0f} ms")
    assert cards > BULK * 0.8
