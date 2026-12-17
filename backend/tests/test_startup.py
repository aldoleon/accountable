from accountable import db
from accountable.app import create_app
from accountable.tables import activities, contacts, deals, organizations
from fastapi.testclient import TestClient
from sqlalchemy import delete


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_a_new_database_is_migrated_and_gets_the_sample_data(tmp_path, monkeypatch, today):
    path = tmp_path / "new" / "accountable.db"
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(path))
    with TestClient(create_app()) as client:
        assert client.get("/api/organizations").json()["total"] >= 20
        assert client.get("/api/deals").json()["total"] >= 80
    engine = db.make_engine(path)
    assert db.current_revision(engine) == "0001"
    engine.dispose()


def test_an_emptied_database_stays_empty_after_a_restart(tmp_path, monkeypatch, today):
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "accountable.db"))
    app = create_app()
    with TestClient(app) as client:
        assert client.get("/api/contacts").json()["total"] > 0
        engine = app.state.engine
        with engine.begin() as conn:
            for table in (activities, deals, contacts, organizations):
                conn.execute(delete(table))
    with TestClient(create_app()) as client:
        for kind in ("organizations", "contacts", "deals"):
            assert client.get(f"/api/{kind}").json()["total"] == 0


def test_records_saved_by_one_app_are_there_in_a_new_one(db_path):
    with TestClient(create_app()) as client:
        org = client.post("/api/organizations", json={"name": "Kept Co"}).json()
        contact = client.post("/api/contacts", json={"name": "Kept Person", "organization_id": org["id"]}).json()
        deal = client.post("/api/deals", json={"name": "Kept deal", "value": 500, "contact_id": contact["id"]}).json()
        client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    with TestClient(create_app()) as client:
        assert client.get(f"/api/organizations/{org['id']}").json()["contact_count"] == 1
        assert client.get(f"/api/contacts/{contact['id']}").json()["status"] == "customer"
        kept = client.get(f"/api/deals/{deal['id']}").json()
        assert kept["stage"] == "won"
        timeline = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
        assert timeline[0]["description"] == "Moved from New to Won"
