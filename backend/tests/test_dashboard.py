"""The dashboard's figures against a hand-built set of data, on several days."""

from datetime import UTC, date, datetime, time, timedelta

import pytest
from accountable.dashboard import first_of_month
from accountable.tables import activities, contacts, deals
from sqlalchemy import insert

DAYS = [
    date(2026, 12, 11),  # an ordinary day
    date(2026, 12, 31),  # the last day of a month (and a year)
    date(2027, 1, 1),  # the first day of a month (and a year)
    date(2027, 2, 15),  # a day in February
]


def local(day: date, hour: int = 12) -> datetime:
    return datetime.combine(day, time(hour)).astimezone().astimezone(UTC)


def build(engine, today: date) -> dict:
    """Deals and activities set relative to `today`, with known figures."""
    this_month = first_of_month(today)
    window_start = first_of_month(today, -11)
    recent = local(today - timedelta(days=20))
    old = local(first_of_month(today, -12) - timedelta(days=30))
    ids = {}

    with engine.begin() as conn:
        contact = conn.execute(
            insert(contacts).values(name="Maria Chen", status="customer", created_at=old, updated_at=old)
        ).inserted_primary_key[0]

        def deal(name, stage, value, probability, close, created, reached):
            ids[name] = conn.execute(
                insert(deals).values(
                    name=name,
                    stage=stage,
                    value=value,
                    probability=probability,
                    close_date=close,
                    position=0,
                    furthest_stage=reached,
                    created_at=created,
                    updated_at=created,
                )
            ).inserted_primary_key[0]

        # Won: two this month, one last month, one 5 months back, one just outside the 12 months.
        deal("Won first of month", "won", 10_000, 100, this_month, recent, "won")
        deal("Won today", "won", 5_000, 100, today, recent, "won")
        deal("Won last month", "won", 20_000, 100, first_of_month(today, -1) + timedelta(days=4), recent, "won")
        five_back = first_of_month(today, -5) + timedelta(days=9)
        deal("Won 5 months back", "won", 7_000, 100, five_back, local(five_back - timedelta(days=10)), "won")
        deal("Won too long ago", "won", 99_000, 100, first_of_month(today, -12), old, "won")
        # Lost: one recent, one on the first day of the 12 months, one the day before it.
        deal("Lost recently", "lost", 3_000, 0, today - timedelta(days=3), recent, "proposal")
        deal("Lost at the edge", "lost", 500, 0, window_start, local(window_start, 9), "new")
        deal("Lost too long ago", "lost", 8_000, 0, window_start - timedelta(days=1), old, "qualified")
        # Open: one per stage; Proposal is a day late; Negotiation has a hand-set probability.
        deal("Open new", "new", 1_000, 10, today + timedelta(days=30), recent, "new")
        deal("Open qualified", "qualified", 2_000, 25, today + timedelta(days=30), recent, "qualified")
        deal("Open proposal", "proposal", 4_000, 50, today - timedelta(days=1), recent, "proposal")
        deal("Open negotiation", "negotiation", 8_000, 80, today, recent, "negotiation")

        def activity(description, happened, follow_up=None, done=False, deal_id=None, type="call", **extra):
            return conn.execute(
                insert(activities).values(
                    type=type,
                    contact_id=None if deal_id else contact,
                    deal_id=deal_id,
                    description=description,
                    happened_at=happened,
                    follow_up_date=follow_up,
                    done=done,
                    created_at=happened,
                    updated_at=happened,
                    **extra,
                )
            ).inserted_primary_key[0]

        earlier = local(today - timedelta(days=10))
        activity("Due yesterday", earlier, today - timedelta(days=1))
        activity("Due today", earlier, today)
        activity("Due in 7 days", earlier, today + timedelta(days=7))
        activity("Due in 8 days", earlier, today + timedelta(days=8))
        activity("Done, was due", earlier, today - timedelta(days=2), done=True)
        activity("Done, coming up", earlier, today + timedelta(days=3), done=True)
        for n in range(11):
            activity(f"Older note {n}", local(today - timedelta(days=30 + n)), type="note")
        activity(
            "Moved from Proposal to Won",
            local(today, 1),
            deal_id=ids["Won today"],
            type="stage_change",
            from_stage="proposal",
            to_stage="won",
        )
    return ids


@pytest.fixture(params=DAYS, ids=[d.isoformat() for d in DAYS])
def figures(request, monkeypatch, engine, client):
    day = request.param
    monkeypatch.setenv("ACCOUNTABLE_TODAY", day.isoformat())
    build(engine, day)
    response = client.get("/api/dashboard")
    assert response.status_code == 200, response.text
    return day, response.json()


def test_revenue_won_this_month_and_last_month(figures):
    day, d = figures
    assert d["today"] == day.isoformat()
    assert d["revenue"]["this_month"] == 15_000
    assert d["revenue"]["this_month_deals"] == 2
    assert d["revenue"]["last_month"] == 20_000
    assert d["revenue"]["last_month_name"] == first_of_month(day, -1).strftime("%B")


def test_12_months_of_revenue_and_deals_won_including_empty_months(figures):
    day, d = figures
    months = d["months"]
    assert [m["month"] for m in months] == [first_of_month(day, n).strftime("%Y-%m") for n in range(-11, 1)]
    assert [m["revenue"] for m in months] == [0] * 6 + [7_000] + [0] * 3 + [20_000, 15_000]
    assert [m["won"] for m in months] == [0] * 6 + [1] + [0] * 3 + [1, 2]


def test_win_rate_open_pipeline_and_late_deals(figures):
    _, d = figures
    assert d["win_rate"]["won"] == 4
    assert d["win_rate"]["lost"] == 2
    assert d["win_rate"]["rate"] == pytest.approx(100 * 4 / 6)
    assert d["open_pipeline"] == {"value": 15_000, "deals": 4, "late": 1, "expected": 9_000}
    assert d["by_stage"] == [
        {"stage": "new", "value": 1_000, "deals": 1},
        {"stage": "qualified", "value": 2_000, "deals": 1},
        {"stage": "proposal", "value": 4_000, "deals": 1},
        {"stage": "negotiation", "value": 8_000, "deals": 1},
    ]


def test_funnel_counts_skipped_stages_and_leaves_lost_out(figures):
    _, d = figures
    steps = {s["stage"]: s for s in d["funnel"]}
    assert [s["stage"] for s in d["funnel"]] == ["new", "qualified", "proposal", "negotiation", "won"]
    assert (steps["new"]["deals"], steps["new"]["value"]) == (10, 60_500)
    assert (steps["qualified"]["deals"], steps["qualified"]["value"]) == (8, 59_000)
    assert (steps["proposal"]["deals"], steps["proposal"]["value"]) == (7, 57_000)
    assert (steps["negotiation"]["deals"], steps["negotiation"]["value"]) == (5, 50_000)
    assert (steps["won"]["deals"], steps["won"]["value"]) == (4, 42_000)
    assert steps["new"]["share"] is None
    assert steps["qualified"]["share"] == pytest.approx(100 * 59_000 / 60_500)
    assert steps["won"]["share"] == pytest.approx(100 * 42_000 / 50_000)


def test_follow_up_edges(figures):
    _, d = figures
    overdue = [f["description"] for f in d["follow_ups"]["overdue"]]
    upcoming = [(f["description"], f["group"]) for f in d["follow_ups"]["upcoming"]]
    assert overdue == ["Due yesterday"]
    assert upcoming == [("Due today", "today"), ("Due in 7 days", "week")]
    assert d["follow_ups"]["overdue"][0]["record"] == {
        "kind": "contact",
        "id": d["follow_ups"]["overdue"][0]["record"]["id"],
        "name": "Maria Chen",
    }


def test_the_10_newest_entries_with_stage_changes(figures):
    _, d = figures
    recent = d["recent_activity"]
    assert len(recent) == 10
    assert recent[0]["description"] == "Moved from Proposal to Won"
    assert recent[0]["record"]["name"] == "Won today"
    assert recent[0]["type"] == "stage_change"
    times = [r["happened_at"] for r in recent]
    assert times == sorted(times, reverse=True)
    assert "Older note 10" not in [r["description"] for r in recent]


def test_an_empty_database(client):
    d = client.get("/api/dashboard").json()
    assert d["win_rate"]["rate"] is None
    assert d["open_pipeline"] == {"value": 0, "deals": 0, "late": 0, "expected": 0}
    assert all(step["deals"] == 0 and step["share"] is None for step in d["funnel"])
    assert d["recent_activity"] == [] and d["follow_ups"] == {"overdue": [], "upcoming": []}
