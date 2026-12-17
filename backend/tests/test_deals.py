import pytest


def stage_changes(api, deal_id):
    return [e for e in api.get(f"/api/deals/{deal_id}/timeline")["items"] if e["type"] == "stage_change"]


def test_new_deal_defaults(api):
    first = api.deal("First")
    second = api.deal("Second")
    assert second["stage"] == "new"
    assert second["probability"] == 10
    assert second["close_date"] == "2027-01-10"  # 30 days after Dec 11, 2026
    assert second["furthest_stage"] == "new"
    assert second["position"] < first["position"]  # the top of its column
    assert second["expected"] == 1000


@pytest.mark.parametrize(
    "stage, probability", [("qualified", 25), ("proposal", 50), ("negotiation", 75), ("won", 100), ("lost", 0)]
)
def test_new_deal_takes_its_stage_probability(api, stage, probability):
    assert api.deal(stage=stage)["probability"] == probability


def test_new_deal_at_won_or_lost_closes_today(api):
    assert api.deal(stage="won")["close_date"] == "2026-12-11"
    assert api.deal(stage="lost")["close_date"] == "2026-12-11"
    assert api.deal(stage="won")["furthest_stage"] == "won"
    assert api.deal(stage="lost")["furthest_stage"] == "new"


def test_new_deal_keeps_what_was_sent(api):
    deal = api.deal(stage="proposal", probability=60, close_date="2027-03-01")
    assert deal["probability"] == 60
    assert deal["close_date"] == "2027-03-01"


@pytest.mark.parametrize(
    "value, ok",
    [
        (0, True),
        (1_000_000_000, True),
        (-1, False),
        (1_000_000_001, False),
        (12.5, False),
        ("abc", False),
        (None, False),
    ],
)
def test_value_from_0_to_a_billion(client, value, ok):
    response = client.post("/api/deals", json={"name": "Deal", "value": value})
    assert (response.status_code == 201) is ok
    if not ok:
        assert response.json()["errors"] == {"value": "Enter a value from $0 to $1,000,000,000"}


def test_required_fields_and_links(client):
    response = client.post("/api/deals", json={})
    assert response.json()["errors"] == {"name": "Enter a name", "value": "Enter a value from $0 to $1,000,000,000"}
    response = client.post("/api/deals", json={"name": "D", "value": 1, "stage": "maybe", "probability": 101})
    assert response.json()["errors"] == {"stage": "Pick a stage", "probability": "Enter a probability from 0 to 100"}
    response = client.post("/api/deals", json={"name": "D", "value": 1, "contact_id": 9, "organization_id": 9})
    assert response.json()["errors"] == {
        "organization_id": "Pick an organization from the list",
        "contact_id": "Pick a contact from the list",
    }


def test_stage_filter_and_counts(api):
    for stage in ["new", "proposal", "negotiation", "won", "won", "lost"]:
        api.deal(f"Deal {stage}", stage=stage)
    page = api.get("/api/deals", stage="open")
    assert page["total"] == 3
    assert page["counts"] == {"all": 6, "open": 3, "won": 2, "lost": 1}
    assert {d["stage"] for d in api.get("/api/deals", stage="won")["items"]} == {"won"}
    assert api.get("/api/deals", stage="lost")["total"] == 1


def test_sort_by_expected_revenue_and_the_other_columns(api, client):
    api.deal("Small sure", value=10_000, stage="negotiation")  # 7,500 expected
    api.deal("Big unlikely", value=50_000, stage="new")  # 5,000
    api.deal("Middle", value=20_000, stage="proposal")  # 10,000
    page = api.get("/api/deals", sort="expected", dir="desc")
    assert [d["name"] for d in page["items"]] == ["Middle", "Small sure", "Big unlikely"]
    assert [d["expected"] for d in page["items"]] == [10_000, 7_500, 5_000]
    assert [d["name"] for d in api.get("/api/deals", sort="stage")["items"]] == ["Big unlikely", "Middle", "Small sure"]
    for column in ["name", "organization", "contact", "value", "probability", "close_date"]:
        assert client.get("/api/deals", params={"sort": column}).status_code == 200
    assert client.get("/api/deals", params={"sort": "position"}).status_code == 422


def test_search_by_name_organization_and_contact(api):
    org = api.organization("Bluegate Freight")
    contact = api.contact("Maria Chen")
    api.deal("Pallet jacks", organization_id=org["id"])
    api.deal("Shelving", contact_id=contact["id"])
    api.deal("Uniforms")
    assert [d["name"] for d in api.get("/api/deals", q="bluegate")["items"]] == ["Pallet jacks"]
    assert [d["name"] for d in api.get("/api/deals", q="maria")["items"]] == ["Shelving"]
    assert api.get("/api/deals", q="maria")["counts"]["all"] == 1


def test_late_flag_and_days_late(api):
    late = api.deal("Late", close_date="2026-12-08")
    due_today = api.deal("Today", close_date="2026-12-11")
    assert (late["late"], late["days_late"]) == (True, 3)
    assert (due_today["late"], due_today["days_late"]) == (False, 0)


def test_no_late_flag_on_won_and_lost(api):
    for stage in ("won", "lost"):
        deal = api.deal(stage=stage, close_date="2026-10-01")
        assert (deal["late"], deal["days_late"]) == (False, 0)


def test_stage_change_without_probability_or_close_date(api):
    contact = api.contact(status="lead")
    deal = api.deal(contact_id=contact["id"], stage="proposal", close_date="2027-02-01")
    other = api.deal("Already won", stage="won")

    won = api.patch(f"/api/deals/{deal['id']}", {"stage": "won"})
    assert won["probability"] == 100
    assert won["close_date"] == "2026-12-11"
    assert won["furthest_stage"] == "won"
    assert won["position"] < other["position"]
    assert won["contact_status"] == "customer"
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"
    changes = stage_changes(api, deal["id"])
    assert len(changes) == 1
    assert changes[0]["description"] == "Moved from Proposal to Won"
    assert (changes[0]["from_stage"], changes[0]["to_stage"]) == ("proposal", "won")


def test_stage_change_keeps_the_probability_and_close_date_sent(api):
    contact = api.contact()
    deal = api.deal(contact_id=contact["id"])
    won = api.patch(f"/api/deals/{deal['id']}", {"stage": "won", "probability": 95, "close_date": "2026-12-05"})
    assert won["probability"] == 95
    assert won["close_date"] == "2026-12-05"
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"
    assert len(stage_changes(api, deal["id"])) == 1


def test_open_stage_change_keeps_the_close_date(api):
    deal = api.deal(close_date="2027-02-01")
    moved = api.patch(f"/api/deals/{deal['id']}", {"stage": "negotiation"})
    assert moved["probability"] == 75
    assert moved["close_date"] == "2027-02-01"
    assert moved["furthest_stage"] == "negotiation"


def test_furthest_stage_doesnt_go_back(api):
    deal = api.deal(stage="negotiation")
    assert api.patch(f"/api/deals/{deal['id']}", {"stage": "qualified"})["furthest_stage"] == "negotiation"
    assert api.patch(f"/api/deals/{deal['id']}", {"stage": "lost"})["furthest_stage"] == "negotiation"
    assert len(stage_changes(api, deal["id"])) == 2


def test_update_without_a_stage_change_keeps_a_hand_set_probability(api):
    deal = api.deal(stage="proposal")
    updated = api.patch(f"/api/deals/{deal['id']}", {"probability": 65, "stage": "proposal", "value": 30_000})
    assert updated["probability"] == 65
    assert updated["value"] == 30_000
    assert api.patch(f"/api/deals/{deal['id']}", {"name": "Renamed"})["probability"] == 65
    assert stage_changes(api, deal["id"]) == []


def test_leaving_won_keeps_the_close_date(api):
    deal = api.deal(stage="won", close_date="2026-11-20")
    reopened = api.patch(f"/api/deals/{deal['id']}", {"stage": "negotiation"})
    assert reopened["close_date"] == "2026-11-20"
    assert reopened["probability"] == 75


def test_creating_at_won_makes_the_contact_a_customer(api):
    contact = api.contact(status="qualified")
    api.deal(stage="won", contact_id=contact["id"])
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"


def test_a_contacts_status_never_goes_down_by_itself(api):
    contact = api.contact(status="lead")
    deal = api.deal(contact_id=contact["id"])
    api.patch(f"/api/deals/{deal['id']}", {"stage": "won"})
    for stage in ("lost", "new", "proposal"):
        api.patch(f"/api/deals/{deal['id']}", {"stage": stage})
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"


def test_a_contact_can_still_be_changed_by_hand(api):
    contact = api.contact()
    api.deal(stage="won", contact_id=contact["id"])
    assert api.patch(f"/api/contacts/{contact['id']}", {"status": "lead"})["status"] == "lead"


def test_new_main_contact_in_the_same_save_becomes_the_customer(api):
    old = api.contact("Old", status="lead")
    new = api.contact("New", status="lead")
    deal = api.deal(contact_id=old["id"])
    api.patch(f"/api/deals/{deal['id']}", {"stage": "won", "contact_id": new["id"]})
    assert api.get(f"/api/contacts/{new['id']}")["status"] == "customer"
    assert api.get(f"/api/contacts/{old['id']}")["status"] == "lead"


def test_deleting_a_deal_deletes_its_activities_and_leaves_the_contact_alone(api, client):
    contact = api.contact(status="lead")
    deal = api.deal(contact_id=contact["id"])
    api.patch(f"/api/deals/{deal['id']}", {"stage": "won"})
    api.activity(deal_id=deal["id"])
    api.activity(contact_id=contact["id"], type="note", description="Their own note")

    assert api.get(f"/api/deals/{deal['id']}/delete-impact") == {"activities": 2, "stage_changes": 1}
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get(f"/api/deals/{deal['id']}").status_code == 404
    after = api.get(f"/api/contacts/{contact['id']}")
    assert after["status"] == "customer"
    assert [e["description"] for e in api.get(f"/api/contacts/{contact['id']}/timeline")["items"]] == ["Their own note"]


def test_missing_deal_is_404(client):
    assert client.get("/api/deals/999").status_code == 404
    assert client.patch("/api/deals/999", json={"name": "X"}).status_code == 404
    assert client.delete("/api/deals/999").status_code == 404
