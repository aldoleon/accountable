import pytest


def test_add_requires_a_name(client):
    response = client.post("/api/organizations", json={})
    assert response.status_code == 422
    assert response.json() == {"errors": {"name": "Enter a name"}}

    response = client.post("/api/organizations", json={"name": "   "})
    assert response.json()["errors"]["name"] == "Enter a name"


def test_add_name_at_most_200_characters(client, api):
    assert api.organization("x" * 200)["name"] == "x" * 200
    response = client.post("/api/organizations", json={"name": "x" * 201})
    assert response.status_code == 422
    assert response.json()["errors"]["name"] == "Use 200 characters or fewer"


def test_add_puts_https_in_front_of_a_website(api):
    assert api.organization(website="northwind.com")["website"] == "https://northwind.com"
    assert api.organization(website="http://old.example.com")["website"] == "http://old.example.com"
    assert api.organization(website="HTTPS://Up.example.com")["website"] == "HTTPS://Up.example.com"
    assert api.organization(website="")["website"] is None


def test_add_trims_and_keeps_every_field(api):
    org = api.organization("  Northwind Supply ", industry="Retail", notes="Pays on time")
    assert org["name"] == "Northwind Supply"
    assert org["industry"] == "Retail"
    assert org["notes"] == "Pays on time"
    assert org["contact_count"] == 0
    assert org["created_at"].endswith("Z")


def test_read_with_its_contacts_and_deals(api):
    org = api.organization()
    other = api.organization("Other Co")
    api.contact("Maria Chen", organization_id=org["id"], job_title="Buyer")
    api.contact("Elsewhere", organization_id=other["id"])
    api.deal("Open deal", value=5000, organization_id=org["id"], close_date="2026-12-01")
    api.deal("Won deal", value=7000, organization_id=org["id"], stage="won")

    detail = api.get(f"/api/organizations/{org['id']}")
    assert [c["name"] for c in detail["contacts"]] == ["Maria Chen"]
    assert {d["name"] for d in detail["deals"]} == {"Open deal", "Won deal"}
    late = next(d for d in detail["deals"] if d["name"] == "Open deal")
    assert late["late"] is True and late["days_late"] == 10
    assert detail["contact_count"] == 1
    assert detail["open_deal_count"] == 1
    assert detail["open_value"] == 5000


def test_update(api, client):
    org = api.organization(industry="Retail")
    updated = api.patch(f"/api/organizations/{org['id']}", {"name": "Northwind Trading", "industry": None})
    assert updated["name"] == "Northwind Trading"
    assert updated["industry"] is None
    response = client.patch(f"/api/organizations/{org['id']}", json={"name": ""})
    assert response.status_code == 422
    assert response.json()["errors"]["name"] == "Enter a name"


def test_missing_organization_is_404(client):
    assert client.get("/api/organizations/999").status_code == 404
    assert client.patch("/api/organizations/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/organizations/999").status_code == 404
    assert client.get("/api/organizations/999/delete-impact").status_code == 404


def names(page: dict) -> list[str]:
    return [item["name"] for item in page["items"]]


def test_search_by_name_website_and_industry_ignoring_case(api):
    api.organization("Northwind Supply", website="northwind.com", industry="Retail")
    api.organization("Bluegate Freight", website="bluegate.io", industry="Logistics")
    api.organization("Harbor Point", website="harborpoint.com", industry="Logistics")

    assert names(api.get("/api/organizations", q="NORTH")) == ["Northwind Supply"]
    assert names(api.get("/api/organizations", q="gate.io")) == ["Bluegate Freight"]
    assert names(api.get("/api/organizations", q="logistics")) == ["Bluegate Freight", "Harbor Point"]
    assert api.get("/api/organizations", q="nothing like this")["total"] == 0


def test_search_matches_percent_and_underscore_literally(api):
    api.organization("100% Organic")
    api.organization("Data_Works")
    api.organization("Data Works")

    assert names(api.get("/api/organizations", q="%")) == ["100% Organic"]
    assert names(api.get("/api/organizations", q="_")) == ["Data_Works"]
    assert names(api.get("/api/organizations", q="a_w")) == ["Data_Works"]


SORT_COLUMNS = ["name", "industry", "website", "contact_count", "open_deal_count", "open_value"]


@pytest.mark.parametrize("column", SORT_COLUMNS)
def test_sort_every_column_both_ways(api, column):
    small = api.organization("Alpha", industry="Construction", website="a.com")
    big = api.organization("Beta", industry="Retail", website="b.com")
    api.contact("One", organization_id=big["id"])
    api.deal("Big", value=9000, organization_id=big["id"])

    ascending = names(api.get("/api/organizations", sort=column, dir="asc"))
    descending = names(api.get("/api/organizations", sort=column, dir="desc"))
    assert ascending == [small["name"], big["name"]]
    assert descending == [big["name"], small["name"]]


def test_name_sort_ignores_case(api):
    api.organization("banana")
    api.organization("Apple")
    api.organization("cherry")
    assert names(api.get("/api/organizations", sort="name")) == ["Apple", "banana", "cherry"]


def test_unknown_sort_is_422(client):
    response = client.get("/api/organizations", params={"sort": "notes"})
    assert response.status_code == 422
    assert "sort" in response.json()["errors"]
    assert client.get("/api/organizations", params={"dir": "up"}).status_code == 422


def test_pages_of_50_with_the_total(api):
    for i in range(120):
        api.organization(f"Org {i:03}")
    first = api.get("/api/organizations")
    assert first["total"] == 120 and first["page_size"] == 50 and len(first["items"]) == 50
    assert first["items"][0]["name"] == "Org 000"
    third = api.get("/api/organizations", page=3)
    assert len(third["items"]) == 20 and third["items"][-1]["name"] == "Org 119"
    assert api.get("/api/organizations", page=4)["items"] == []


def test_delete_keeps_its_contacts_and_deals_with_no_organization(api, client):
    org = api.organization()
    for name in ("Maria Chen", "Sam Patel"):
        api.contact(name, organization_id=org["id"])
    deal = api.deal(organization_id=org["id"])

    impact = api.get(f"/api/organizations/{org['id']}/delete-impact")
    assert impact == {"contacts": 2, "deals": 1}

    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404
    contacts = api.get("/api/contacts")["items"]
    assert len(contacts) == 2 and all(c["organization_id"] is None for c in contacts)
    assert api.get(f"/api/deals/{deal['id']}")["organization_id"] is None


def test_industries_list_has_no_repeats(api):
    api.organization("A", industry="Retail")
    api.organization("B", industry="retail")
    api.organization("C", industry="Logistics")
    api.organization("D")
    industries = api.get("/api/organizations/industries")
    assert len(industries) == 2
    assert industries[0] == "Logistics"
    assert industries[1].lower() == "retail"
