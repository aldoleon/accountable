import builtins
from collections import Counter
from datetime import date, timedelta

import pytest
from accountable import seed
from accountable.deals import furthest
from accountable.tables import OPEN_STAGES, STAGES, activities, contacts, deals, organizations
from conftest import TODAY
from sqlalchemy import func, select


def rows(engine, table):
    with engine.connect() as conn:
        return [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]


def count(engine, table):
    with engine.connect() as conn:
        return conn.execute(select(func.count()).select_from(table)).scalar_one()


@pytest.fixture
def seeded(engine):
    seed.reset(engine)
    return engine


def test_counts_within_the_specs_ranges(seeded):
    assert 22 <= count(seeded, organizations) <= 26
    assert 60 <= count(seeded, contacts) <= 80
    assert 80 <= count(seeded, deals) <= 100
    logged = [a for a in rows(seeded, activities) if a["type"] != "stage_change"]
    assert 270 <= len(logged) <= 330

    statuses = Counter(c["status"] for c in rows(seeded, contacts))
    assert 25 <= statuses["lead"] <= 35
    assert 12 <= statuses["qualified"] <= 18
    assert 22 <= statuses["customer"] <= 28

    all_deals = rows(seeded, deals)
    stages = Counter(d["stage"] for d in all_deals)
    assert 30 <= sum(stages[s] for s in OPEN_STAGES) <= 40
    assert 35 <= stages["won"] <= 45
    assert 12 <= stages["lost"] <= 18
    assert all(2_000 <= d["value"] <= 150_000 for d in all_deals)
    assert sum(8_000 <= d["value"] <= 60_000 for d in all_deals) > len(all_deals) * 0.6
    assert sum(d["organization_id"] is None for d in all_deals) >= 1
    assert sum(d["contact_id"] is None for d in all_deals) >= 1
    assert sum(c["organization_id"] is None for c in rows(seeded, contacts)) >= 1


def test_every_status_stage_and_industry_present(seeded):
    assert {c["status"] for c in rows(seeded, contacts)} == {"lead", "qualified", "customer"}
    assert {d["stage"] for d in rows(seeded, deals)} == set(STAGES)
    assert len({o["industry"] for o in rows(seeded, organizations)}) == 8
    assert all(o["website"].startswith("https://") for o in rows(seeded, organizations))


def test_open_deals_close_over_the_next_4_months_with_5_late(seeded):
    open_deals = [d for d in rows(seeded, deals) if d["stage"] in OPEN_STAGES]
    late = [d for d in open_deals if d["close_date"] < TODAY]
    assert len(late) == 5
    assert all(d["close_date"] <= TODAY + timedelta(days=123) for d in open_deals)


def test_won_deals_in_each_of_the_last_12_months(seeded):
    won = [d for d in rows(seeded, deals) if d["stage"] == "won"]
    months = Counter((d["close_date"].year, d["close_date"].month) for d in won)
    expected = set()
    year, month = TODAY.year, TODAY.month
    for _ in range(12):
        expected.add((year, month))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    assert set(months) == expected
    # A gentle rise: the second half of the year earns more than the first.
    revenue = Counter()
    for d in won:
        revenue[(d["close_date"].year, d["close_date"].month)] += d["value"]
    by_month = [revenue[m] for m in sorted(revenue)]
    assert sum(by_month[5:11]) > sum(by_month[0:6])


def test_won_deals_contacts_are_customers(seeded):
    status = {c["id"]: c["status"] for c in rows(seeded, contacts)}
    won = [d for d in rows(seeded, deals) if d["stage"] == "won" and d["contact_id"]]
    assert won and all(status[d["contact_id"]] == "customer" for d in won)


def test_stage_changes_match_each_deals_path_and_furthest_stage(seeded):
    changes = {}
    for entry in sorted(rows(seeded, activities), key=lambda a: (a["happened_at"], a["id"])):
        if entry["type"] == "stage_change":
            changes.setdefault(entry["deal_id"], []).append(entry)
    for deal in rows(seeded, deals):
        steps = changes.get(deal["id"], [])
        reached = "new"
        current = "new"
        for step in steps:
            assert step["from_stage"] == current
            assert step["happened_at"] >= deal["created_at"]
            current = step["to_stage"]
            reached = furthest(reached, current)
        assert current == deal["stage"], deal["name"]
        assert reached == deal["furthest_stage"], deal["name"]
        if deal["stage"] in ("won", "lost"):
            assert steps[-1]["happened_at"].astimezone().date() == deal["close_date"]


def test_about_8_overdue_and_10_upcoming_follow_ups(seeded):
    follow_ups = [a for a in rows(seeded, activities) if a["follow_up_date"] and not a["done"]]
    overdue = [a for a in follow_ups if a["follow_up_date"] < TODAY]
    upcoming = [a for a in follow_ups if TODAY <= a["follow_up_date"] <= TODAY + timedelta(days=7)]
    assert 6 <= len(overdue) <= 10
    assert 8 <= len(upcoming) <= 12
    assert any(a["follow_up_date"] > TODAY + timedelta(days=7) for a in follow_ups)
    assert any(a["done"] for a in rows(seeded, activities))


def test_activities_fall_in_the_last_90_days_and_before_today(seeded):
    logged = [a for a in rows(seeded, activities) if a["type"] != "stage_change"]
    days = [a["happened_at"].astimezone().date() for a in logged]
    assert min(days) >= TODAY - timedelta(days=90)
    assert max(days) < TODAY
    assert {a["type"] for a in logged} == {"note", "call", "email"}


def test_the_same_data_twice_on_one_day():
    first = seed.build(TODAY)
    second = seed.build(TODAY)
    assert first == second


def test_dates_move_along_on_another_day():
    first = seed.build(TODAY)
    later = seed.build(TODAY + timedelta(days=40))
    assert [d["name"] for d in first.deals] != [] and first.deals != later.deals
    late_now = sorted(d["close_date"] for d in first.deals if d["stage"] in OPEN_STAGES and d["close_date"] < TODAY)
    late_later = sorted(
        d["close_date"]
        for d in later.deals
        if d["stage"] in OPEN_STAGES and d["close_date"] < TODAY + timedelta(days=40)
    )
    assert [day + timedelta(days=40) for day in late_now] == late_later


@pytest.mark.parametrize("day", [date(2026, 12, 1), date(2027, 1, 31), date(2027, 2, 28), date(2028, 2, 29)])
def test_builds_on_month_edges(day):
    data = seed.build(day)
    months = {(d["close_date"].year, d["close_date"].month) for d in data.deals if d["stage"] == "won"}
    assert len(months) == 12
    assert max(a["happened_at"] for a in data.activities).astimezone().date() <= day


def test_a_reset_removes_added_records(api, engine):
    seed.reset(engine)
    before = count(engine, organizations)
    api.organization("Added by hand")
    assert count(engine, organizations) == before + 1
    seed.reset(engine)
    assert count(engine, organizations) == before
    assert all(o["name"] != "Added by hand" for o in rows(engine, organizations))


def test_without_yes_nothing_changes(db_path, engine, monkeypatch, capsys):
    monkeypatch.setattr(builtins, "input", lambda prompt: "no")
    assert seed.main([]) == 1
    assert count(engine, organizations) == 0
    assert "Nothing changed" in capsys.readouterr().out


def test_yes_loads_after_asking(db_path, engine, monkeypatch):
    asked = []
    monkeypatch.setattr(builtins, "input", lambda prompt: asked.append(prompt) or "yes")
    assert seed.main([]) == 0
    assert asked == [seed.PROMPT]
    assert count(engine, organizations) > 0


def test_yes_flag_skips_the_question(db_path, engine, monkeypatch):
    def refuse(prompt):
        raise AssertionError("should not ask")

    monkeypatch.setattr(builtins, "input", refuse)
    assert seed.main(["--yes"]) == 0
    assert count(engine, organizations) > 0


def test_a_reset_works_while_another_connection_has_the_database_open(engine):
    seed.reset(engine)
    reader = engine.connect()
    try:
        # An unfinished read keeps a snapshot of the database open.
        result = reader.execute(select(activities))
        result.fetchone()
        seed.reset(engine)
        result.close()
    finally:
        reader.close()
    assert count(engine, deals) > 0


def test_bulk_adds_records_to_each_table(engine):
    seed.reset(engine, bulk=50)
    data = seed.build(TODAY)
    assert count(engine, organizations) == len(data.organizations) + 50
    assert count(engine, contacts) == len(data.contacts) + 50
    assert count(engine, deals) == len(data.deals) + 50
    assert count(engine, activities) == len(data.activities) + 50
