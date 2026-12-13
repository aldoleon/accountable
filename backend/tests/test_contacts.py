import pytest


def test_add_starts_as_a_lead(api):
    contact = api.contact("Maria Chen", email="maria@northwind.com", phone="555-0100", job_title="Buyer")
    assert contact["status"] == "lead"
    assert contact["email"] == "maria@northwind.com"
    assert contact["organization_name"] is None


@pytest.mark.parametrize("email", ["maria", "maria@", "@northwind.com", "maria@northwind", "maria chen@x.com"])
def test_email_must_look_like_an_email(client, email):
    response = client.post("/api/contacts", json={"name": "Maria", "email": email})
    assert response.status_code == 422
    assert response.json()["errors"] == {"email": "Enter an email address like name@company.com"}


def test_name_is_required_and_status_checked(client):
    response = client.post("/api/contacts", json={"status": "boss"})
    assert response.json()["errors"] == {"name": "Enter a name", "status": "Pick Lead, Qualified or Customer"}


def test_organization_must_exist(client):
    response = client.post("/api/contacts", json={"name": "Maria", "organization_id": 999})
    assert response.status_code == 422
    assert response.json()["errors"] == {"organization_id": "Pick an organization from the list"}


def test_read_with_organization_and_deals_and_update(api, client):
    org = api.organization()
    contact = api.contact(organization_id=org["id"])
    api.deal("Their deal", contact_id=contact["id"])
    detail = api.get(f"/api/contacts/{contact['id']}")
    assert detail["organization_name"] == "Northwind Supply"
    assert [d["name"] for d in detail["deals"]] == ["Their deal"]

    updated = api.patch(f"/api/contacts/{contact['id']}", {"status": "customer", "organization_id": None})
    assert updated["status"] == "customer" and updated["organization_id"] is None
    assert client.patch(f"/api/contacts/{contact['id']}", json={"status": None}).status_code == 422
    assert client.get("/api/contacts/999").status_code == 404


def test_status_filter_and_its_counts(api):
    for name, status in [("A", "lead"), ("B", "lead"), ("C", "qualified"), ("D", "customer"), ("E", "lead")]:
        api.contact(name, status=status)

    page = api.get("/api/contacts", status="lead")
    assert [c["name"] for c in page["items"]] == ["A", "B", "E"]
    assert page["total"] == 3
    assert page["counts"] == {"all": 5, "lead": 3, "qualified": 1, "customer": 1}
    assert api.get("/api/contacts", status="customer")["total"] == 1
    assert api.get("/api/contacts")["total"] == 5


def test_counts_follow_the_search(api):
    api.contact("Maria Chen", status="lead")
    api.contact("Maria Lopez", status="customer")
    api.contact("Sam Patel", status="lead")
    page = api.get("/api/contacts", q="maria")
    assert page["counts"] == {"all": 2, "lead": 1, "qualified": 0, "customer": 1}


def test_unknown_status_filter_is_422(client):
    assert client.get("/api/contacts", params={"status": "vip"}).status_code == 422


def test_search_by_organization_name_and_other_fields(api):
    org = api.organization("Bluegate Freight")
    api.contact("Maria Chen", organization_id=org["id"])
    api.contact("Sam Patel", email="sam@harbor.com", phone="555-0199", job_title="Fleet manager")

    def found(q):
        return [c["name"] for c in api.get("/api/contacts", q=q)["items"]]

    assert found("bluegate") == ["Maria Chen"]
    assert found("HARBOR") == ["Sam Patel"]
    assert found("0199") == ["Sam Patel"]
    assert found("fleet") == ["Sam Patel"]


@pytest.mark.parametrize("column", ["name", "organization", "job_title", "email", "phone", "status"])
def test_sort_every_column_both_ways(api, column):
    a = api.organization("Alpha")
    b = api.organization("Beta")
    api.contact("Ann", organization_id=a["id"], job_title="Analyst", email="a@x.com", phone="1", status="lead")
    api.contact("Bob", organization_id=b["id"], job_title="Buyer", email="b@x.com", phone="2", status="customer")
    ascending = [c["name"] for c in api.get("/api/contacts", sort=column, dir="asc")["items"]]
    descending = [c["name"] for c in api.get("/api/contacts", sort=column, dir="desc")["items"]]
    assert ascending == ["Ann", "Bob"]
    assert descending == ["Bob", "Ann"]


def test_delete_keeps_their_deals_and_deletes_their_activities(api, client):
    contact = api.contact()
    other = api.contact("Sam Patel")
    first = api.deal("First", contact_id=contact["id"])
    second = api.deal("Second", contact_id=contact["id"])
    api.activity(contact_id=contact["id"])
    api.activity(contact_id=contact["id"], type="note", description="Likes email")
    api.activity(contact_id=other["id"])
    deal_note = api.activity(deal_id=first["id"], type="note", description="On the deal")

    assert api.get(f"/api/contacts/{contact['id']}/delete-impact") == {"deals": 2, "activities": 2}
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204

    for deal in (first, second):
        assert api.get(f"/api/deals/{deal['id']}")["contact_id"] is None
    # The deal's own activity stays with the deal, and the other contact's stays too.
    assert [e["id"] for e in api.get(f"/api/deals/{first['id']}/timeline")["items"]] == [deal_note["id"]]
    assert len(api.get(f"/api/contacts/{other['id']}/timeline")["items"]) == 1
    assert client.get(f"/api/contacts/{contact['id']}/timeline").status_code == 404
