from datetime import datetime, timedelta, timezone

import pytest
from accountable import config


def at(hours_ago: float) -> str:
    """A time `hours_ago` before now, as the browser sends it."""
    return (config.now() - timedelta(hours=hours_ago)).isoformat()


def descriptions(page: dict) -> list[str]:
    return [e["description"] for e in page["items"]]


def test_logged_on_exactly_one_contact_or_deal(api, client):
    contact = api.contact()
    deal = api.deal()
    for body in ({}, {"contact_id": contact["id"], "deal_id": deal["id"]}):
        response = client.post("/api/activities", json={"type": "note", "description": "Hi", **body})
        assert response.status_code == 422
        assert response.json()["errors"] == {"record": "Log it on one contact or one deal"}
    response = client.post("/api/activities", json={"type": "note", "description": "Hi", "deal_id": 999})
    assert response.json()["errors"] == {"deal_id": "Pick a deal that exists"}

    entry = api.activity(contact_id=contact["id"])
    assert entry["record"] == {"kind": "contact", "id": contact["id"], "name": "Maria Chen"}
    entry = api.activity(deal_id=deal["id"])
    assert entry["record"] == {"kind": "deal", "id": deal["id"], "name": "Fleet tracking rollout"}


def test_description_required_and_type_checked(api, client):
    contact = api.contact()
    response = client.post("/api/activities", json={"contact_id": contact["id"], "type": "meeting", "description": ""})
    assert response.json()["errors"] == {"type": "Pick note, call or email", "description": "Enter a description"}
    response = client.post(
        "/api/activities", json={"contact_id": contact["id"], "type": "stage_change", "description": "Sneaky"}
    )
    assert response.json()["errors"] == {"type": "Pick note, call or email"}
    response = client.post(
        "/api/activities", json={"contact_id": contact["id"], "type": "note", "description": "x" * 5001}
    )
    assert response.json()["errors"] == {"description": "Use 5,000 characters or fewer"}


def test_when_defaults_to_now_and_cant_be_in_the_future(api, client):
    contact = api.contact()
    entry = api.activity(contact_id=contact["id"])
    assert abs(datetime.fromisoformat(entry["happened_at"]) - config.now()) < timedelta(seconds=5)

    earlier = api.activity(contact_id=contact["id"], happened_at=at(30))
    assert datetime.fromisoformat(earlier["happened_at"]) < config.now() - timedelta(hours=29)

    response = client.post(
        "/api/activities",
        json={"contact_id": contact["id"], "type": "call", "description": "Later", "happened_at": at(-1)},
    )
    assert response.json()["errors"] == {"happened_at": "Pick a time that has already happened"}
    response = client.post(
        "/api/activities",
        json={"contact_id": contact["id"], "type": "call", "description": "No zone", "happened_at": "2026-12-01T10:00"},
    )
    assert response.json()["errors"] == {"happened_at": "Enter a date and time"}


def test_done_only_with_a_follow_up_date(api, client):
    contact = api.contact()
    response = client.post(
        "/api/activities", json={"contact_id": contact["id"], "type": "call", "description": "Hi", "done": True}
    )
    assert response.json()["errors"] == {"done": "Add a follow-up date first"}

    entry = api.activity(contact_id=contact["id"], follow_up_date="2026-12-15")
    assert entry["done"] is False
    done = api.patch(f"/api/activities/{entry['id']}", {"done": True})
    assert done["done"] is True
    # Taking the follow-up date away takes "done" with it.
    cleared = api.patch(f"/api/activities/{entry['id']}", {"follow_up_date": None})
    assert cleared["follow_up_date"] is None and cleared["done"] is False
    response = client.patch(f"/api/activities/{entry['id']}", json={"done": True})
    assert response.json()["errors"] == {"done": "Add a follow-up date first"}


def test_edit_and_delete(api, client):
    contact = api.contact()
    entry = api.activity(contact_id=contact["id"])
    edited = api.patch(
        f"/api/activities/{entry['id']}",
        {"type": "email", "description": "Sent the quote", "happened_at": at(2), "follow_up_date": "2026-12-20"},
    )
    assert (edited["type"], edited["description"], edited["follow_up_date"]) == (
        "email",
        "Sent the quote",
        "2026-12-20",
    )
    assert client.patch(f"/api/activities/{entry['id']}", json={"description": ""}).status_code == 422

    assert client.delete(f"/api/activities/{entry['id']}").status_code == 204
    assert api.get(f"/api/contacts/{contact['id']}/timeline")["items"] == []
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 404
    assert client.patch("/api/activities/999", json={"description": "x"}).status_code == 404


def test_stage_change_entries_refuse_edits_and_deletes(api, client):
    deal = api.deal()
    api.patch(f"/api/deals/{deal['id']}", {"stage": "qualified"})
    entry = api.get(f"/api/deals/{deal['id']}/timeline")["items"][0]
    assert entry["type"] == "stage_change"

    response = client.patch(f"/api/activities/{entry['id']}", json={"description": "Rewritten"})
    assert response.status_code == 422
    assert response.json()["errors"] == {"activity": "Stage changes can't be edited or deleted"}
    assert client.delete(f"/api/activities/{entry['id']}").status_code == 422
    assert api.get(f"/api/deals/{deal['id']}/timeline")["items"][0]["description"] == "Moved from New to Qualified"


@pytest.fixture
def world(api):
    """An organization with two contacts and two deals, and activity on each."""
    org = api.organization()
    maria = api.contact("Maria Chen", organization_id=org["id"])
    sam = api.contact("Sam Patel", organization_id=org["id"])
    outsider = api.contact("Outsider")
    fleet = api.deal("Fleet rollout", organization_id=org["id"], contact_id=maria["id"])
    racks = api.deal("Racks", organization_id=org["id"], contact_id=sam["id"])
    loner = api.deal("Loner", contact_id=maria["id"])  # Maria's, but not the organization's

    api.activity("Maria call", contact_id=maria["id"], happened_at=at(10))
    api.activity("Fleet note", type="note", deal_id=fleet["id"], happened_at=at(8))
    api.activity("Sam email", type="email", contact_id=sam["id"], happened_at=at(6))
    api.activity("Racks call", deal_id=racks["id"], happened_at=at(4))
    api.activity("Loner note", type="note", deal_id=loner["id"], happened_at=at(3))
    api.activity("Outsider call", contact_id=outsider["id"], happened_at=at(2))
    api.patch(f"/api/deals/{fleet['id']}", {"stage": "proposal"})  # a stage change, now
    return {"org": org, "maria": maria, "sam": sam, "fleet": fleet, "racks": racks, "loner": loner}


def test_deal_timeline_newest_first(api, world):
    page = api.get(f"/api/deals/{world['fleet']['id']}/timeline")
    assert descriptions(page) == ["Moved from New to Proposal", "Fleet note"]
    assert all(e["record"]["name"] == "Fleet rollout" for e in page["items"])
    assert page["next_cursor"] is None


def test_contact_timeline_includes_their_deals(api, world):
    page = api.get(f"/api/contacts/{world['maria']['id']}/timeline")
    assert descriptions(page) == ["Moved from New to Proposal", "Loner note", "Fleet note", "Maria call"]
    records = {e["description"]: e["record"]["name"] for e in page["items"]}
    assert records["Fleet note"] == "Fleet rollout"
    assert records["Maria call"] == "Maria Chen"


def test_organization_timeline_rolls_up_contacts_and_deals(api, world):
    page = api.get(f"/api/organizations/{world['org']['id']}/timeline")
    assert descriptions(page) == ["Moved from New to Proposal", "Racks call", "Sam email", "Fleet note", "Maria call"]


def test_contact_timeline_follows_the_deals_current_main_contact(api, world):
    api.patch(f"/api/deals/{world['fleet']['id']}", {"contact_id": world["sam"]["id"]})
    maria = descriptions(api.get(f"/api/contacts/{world['maria']['id']}/timeline"))
    sam = descriptions(api.get(f"/api/contacts/{world['sam']['id']}/timeline"))
    assert "Fleet note" not in maria and "Moved from New to Proposal" not in maria
    assert "Fleet note" in sam and "Moved from New to Proposal" in sam


def test_missing_records_timelines_are_404(client):
    for kind in ("deals", "contacts", "organizations"):
        assert client.get(f"/api/{kind}/999/timeline").status_code == 404


def test_paging_with_the_cursor_has_no_repeats_or_gaps(api, client):
    contact = api.contact()
    for i in range(7):
        api.activity(f"Call {i}", contact_id=contact["id"], happened_at=at(20 - i))
    # Two entries at the very same time, to check the id breaks the tie.
    same = at(30)
    api.activity("Twin A", contact_id=contact["id"], happened_at=same)
    api.activity("Twin B", contact_id=contact["id"], happened_at=same)

    path = f"/api/contacts/{contact['id']}/timeline"
    first = api.get(path, limit=4)
    assert descriptions(first) == ["Call 6", "Call 5", "Call 4", "Call 3"]
    # An entry added between pages lands at the top and doesn't shift the later pages.
    api.activity("New call", contact_id=contact["id"])
    second = api.get(path, limit=4, before=first["next_cursor"])
    assert descriptions(second) == ["Call 2", "Call 1", "Call 0", "Twin B"]
    third = api.get(path, limit=4, before=second["next_cursor"])
    assert descriptions(third) == ["Twin A"]
    assert third["next_cursor"] is None
    assert descriptions(api.get(path, limit=1)) == ["New call"]
    assert client.get(path, params={"before": "nonsense"}).status_code == 422


def test_times_come_back_in_utc(api):
    contact = api.contact()
    sent = datetime(2026, 12, 10, 9, 30, tzinfo=timezone(timedelta(hours=-5)))
    entry = api.activity(contact_id=contact["id"], happened_at=sent.isoformat())
    assert entry["happened_at"] == "2026-12-10T14:30:00Z"
