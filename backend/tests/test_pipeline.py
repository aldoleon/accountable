from datetime import timedelta

import pytest
from conftest import TODAY


def column(board: dict, stage: str) -> list[str]:
    return [card["name"] for card in next(c for c in board["columns"] if c["stage"] == stage)["cards"]]


def board(api) -> dict:
    return api.get("/api/pipeline")


def move(client, deal_id: int, stage: str, after_id: int | None = None):
    return client.post(f"/api/deals/{deal_id}/move", json={"stage": stage, "after_id": after_id})


def test_board_has_open_deals_and_closed_ones_inside_90_days(api):
    api.deal("Open", stage="proposal")
    api.deal("Won at day 90", stage="won", close_date=str(TODAY - timedelta(days=90)))
    api.deal("Won at day 91", stage="won", close_date=str(TODAY - timedelta(days=91)))
    api.deal("Lost at day 90", stage="lost", close_date=str(TODAY - timedelta(days=90)))
    api.deal("Lost at day 91", stage="lost", close_date=str(TODAY - timedelta(days=91)))
    api.deal("Won, future close", stage="won", close_date=str(TODAY + timedelta(days=5)))
    b = board(api)
    assert [c["stage"] for c in b["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert column(b, "proposal") == ["Open"]
    assert set(column(b, "won")) == {"Won at day 90", "Won, future close"}
    assert column(b, "lost") == ["Lost at day 90"]


def test_cards_in_order_of_position(api):
    for name in ("First added", "Second added", "Third added"):
        api.deal(name)
    # New deals go to the top, so the newest comes first.
    assert column(board(api), "new") == ["Third added", "Second added", "First added"]


def test_board_and_column_totals_and_late_flags(api):
    org = api.organization("Northwind")
    api.deal("A", value=10_000, organization_id=org["id"])  # 10%: 1,000 expected
    api.deal("B", value=20_000, stage="proposal", close_date=str(TODAY - timedelta(days=3)))  # 50%: 10,000
    api.deal("C", value=4_000, stage="proposal", probability=75)  # 3,000
    api.deal("D", value=7_000, stage="won")
    b = board(api)
    columns = {c["stage"]: c for c in b["columns"]}
    assert (columns["new"]["count"], columns["new"]["value"], columns["new"]["expected"]) == (1, 10_000, 1_000)
    assert (columns["proposal"]["count"], columns["proposal"]["value"], columns["proposal"]["expected"]) == (
        2,
        24_000,
        13_000,
    )
    assert (columns["won"]["value"], columns["won"]["expected"]) == (7_000, 7_000)
    assert b["totals"] == {"open_value": 34_000, "expected": 14_000, "open_deals": 3, "late": 1}
    cards = {card["name"]: card for c in b["columns"] for card in c["cards"]}
    assert (cards["B"]["late"], cards["B"]["days_late"]) == (True, 3)
    assert cards["A"]["late"] is False
    assert cards["A"]["organization_name"] == "Northwind"


@pytest.fixture
def lanes(api):
    """New: N1, N2, N3 (top to bottom). Proposal: P1, P2, P3."""
    made = {}
    for name in ("N3", "N2", "N1"):
        made[name] = api.deal(name)
    for name in ("P3", "P2", "P1"):
        made[name] = api.deal(name, stage="proposal")
    assert column(board(api), "new") == ["N1", "N2", "N3"]
    assert column(board(api), "proposal") == ["P1", "P2", "P3"]
    return made


def test_move_to_the_top_of_another_column(api, client, lanes):
    assert move(client, lanes["N2"]["id"], "proposal").status_code == 200
    b = board(api)
    assert column(b, "proposal") == ["N2", "P1", "P2", "P3"]
    assert column(b, "new") == ["N1", "N3"]


def test_move_after_a_card_in_another_column(api, client, lanes):
    response = move(client, lanes["N1"]["id"], "proposal", lanes["P2"]["id"])
    assert response.status_code == 200
    assert response.json()["stage"] == "proposal"
    assert column(board(api), "proposal") == ["P1", "P2", "N1", "P3"]
    # And to the bottom.
    move(client, lanes["N2"]["id"], "proposal", lanes["P3"]["id"])
    assert column(board(api), "proposal") == ["P1", "P2", "N1", "P3", "N2"]


def test_moves_up_and_down_within_a_column(api, client, lanes):
    move(client, lanes["N1"]["id"], "new", lanes["N3"]["id"])  # top to bottom
    assert column(board(api), "new") == ["N2", "N3", "N1"]
    move(client, lanes["N1"]["id"], "new", None)  # bottom to top
    assert column(board(api), "new") == ["N1", "N2", "N3"]
    move(client, lanes["N3"]["id"], "new", lanes["N1"]["id"])  # up one
    assert column(board(api), "new") == ["N1", "N3", "N2"]
    # A move within a column changes no stage, so it leaves no stage-change entry.
    assert api.get(f"/api/deals/{lanes['N1']['id']}/timeline")["items"] == []


def test_the_order_is_the_same_when_read_again(api, client, lanes):
    move(client, lanes["P3"]["id"], "proposal", None)
    move(client, lanes["N2"]["id"], "proposal", lanes["P1"]["id"])
    first = board(api)
    assert first == board(api)
    assert column(first, "proposal") == ["P3", "P1", "N2", "P2"]


def test_after_id_from_another_column_is_422_and_changes_nothing(api, client, lanes):
    before = board(api)
    response = move(client, lanes["N1"]["id"], "proposal", lanes["N2"]["id"])
    assert response.status_code == 422
    assert response.json()["errors"] == {"after_id": "Pick a card in the Proposal column"}
    assert move(client, lanes["N1"]["id"], "new", lanes["N1"]["id"]).status_code == 422
    assert move(client, lanes["N1"]["id"], "new", 999).status_code == 422
    assert move(client, lanes["N1"]["id"], "someday").status_code == 422
    assert move(client, 999, "new").status_code == 404
    assert board(api) == before
    assert api.get(f"/api/deals/{lanes['N1']['id']}/timeline")["items"] == []


def test_older_won_cards_keep_their_order_around_a_move(api, client, engine):
    old = [api.deal(f"Old won {n}", stage="won", close_date=str(TODAY - timedelta(days=200 + n))) for n in range(3)]
    recent = [api.deal(f"Recent won {n}", stage="won") for n in range(2)]
    # The hidden cards sit between and around the visible ones.
    move(client, old[0]["id"], "won", recent[1]["id"])
    move(client, old[1]["id"], "won", None)
    hidden_order = [d["name"] for d in api.get("/api/deals", stage="won", page_size=100)["items"]]
    assert len(hidden_order) == 5
    mover = api.deal("Mover", stage="negotiation")
    move(client, mover["id"], "won", recent[0]["id"])

    from accountable.tables import deals
    from sqlalchemy import select

    with engine.connect() as conn:
        order = [
            r.name
            for r in conn.execute(
                select(deals.c.name).where(deals.c.stage == "won").order_by(deals.c.position, deals.c.id)
            )
        ]
    assert order == ["Old won 1", "Recent won 1", "Old won 0", "Recent won 0", "Mover", "Old won 2"]
    assert column(board(api), "won") == ["Recent won 1", "Recent won 0", "Mover"]


@pytest.mark.parametrize("how", ["patch", "move"])
def test_moves_apply_the_same_rules_as_updates(api, client, how):
    contact = api.contact(status="lead")
    deal = api.deal(contact_id=contact["id"], stage="negotiation", probability=90, close_date="2027-02-01")
    if how == "patch":
        api.patch(f"/api/deals/{deal['id']}", {"stage": "won"})
    else:
        assert move(client, deal["id"], "won").status_code == 200
    after = api.get(f"/api/deals/{deal['id']}")
    assert after["probability"] == 100
    assert after["close_date"] == TODAY.isoformat()
    assert after["furthest_stage"] == "won"
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"
    entries = api.get(f"/api/deals/{deal['id']}/timeline")["items"]
    assert [e["description"] for e in entries] == ["Moved from Negotiation to Won"]
    # And back out again: the close date stays, the probability follows the stage.
    if how == "patch":
        api.patch(f"/api/deals/{deal['id']}", {"stage": "proposal"})
    else:
        move(client, deal["id"], "proposal")
    reopened = api.get(f"/api/deals/{deal['id']}")
    assert (reopened["probability"], reopened["close_date"]) == (50, TODAY.isoformat())
    assert api.get(f"/api/contacts/{contact['id']}")["status"] == "customer"
