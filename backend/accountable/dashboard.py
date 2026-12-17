"""Every dashboard figure (spec 1.4), from a few aggregate queries, in one response.

"This month" is the calendar month today falls in, and "the last 12 months" are
this month and the 11 before it. Deals count as won in the month of their close date.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Any, Literal

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Connection, and_, func, select

from accountable import config
from accountable.db import EngineDep
from accountable.deals import FUNNEL_STAGES
from accountable.tables import OPEN_STAGES, activities, contacts, deals

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

FOLLOW_UP_DAYS = 7
RECENT_ENTRIES = 10


class Revenue(BaseModel):
    this_month: int
    this_month_deals: int
    last_month: int
    last_month_name: str


class Month(BaseModel):
    month: str  # "2026-12"
    revenue: int
    won: int


class WinRate(BaseModel):
    rate: float | None
    won: int
    lost: int


class OpenPipeline(BaseModel):
    value: int
    deals: int
    late: int
    expected: float


class StageTotal(BaseModel):
    stage: str
    value: int
    deals: int


class FunnelStep(BaseModel):
    stage: str
    value: int
    deals: int
    share: float | None  # of the stage before, by value


class Record(BaseModel):
    kind: Literal["contact", "deal"]
    id: int
    name: str


class FollowUp(BaseModel):
    id: int
    type: str
    description: str | None
    follow_up_date: date
    happened_at: datetime
    group: Literal["overdue", "today", "week"]
    record: Record


class FollowUps(BaseModel):
    overdue: list[FollowUp]
    upcoming: list[FollowUp]


class Entry(BaseModel):
    id: int
    type: str
    description: str | None
    from_stage: str | None
    to_stage: str | None
    happened_at: datetime
    record: Record


class Dashboard(BaseModel):
    today: date
    revenue: Revenue
    months: list[Month]
    win_rate: WinRate
    open_pipeline: OpenPipeline
    by_stage: list[StageTotal]
    funnel: list[FunnelStep]
    follow_ups: FollowUps
    recent_activity: list[Entry]


def first_of_month(day: date, months_later: int = 0) -> date:
    index = day.year * 12 + day.month - 1 + months_later
    return date(index // 12, index % 12 + 1, 1)


def _record(row) -> dict:
    if row["deal_id"] is not None:
        return {"kind": "deal", "id": row["deal_id"], "name": row["deal_name"]}
    return {"kind": "contact", "id": row["contact_id"], "name": row["contact_name"]}


_ENTRY = (
    select(activities, contacts.c.name.label("contact_name"), deals.c.name.label("deal_name"))
    .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
    .outerjoin(deals, activities.c.deal_id == deals.c.id)
)


def dashboard(conn: Connection) -> dict:
    today = config.today()
    months = [first_of_month(today, n) for n in range(-11, 1)]
    window = and_(deals.c.close_date >= months[0], deals.c.close_date < first_of_month(today, 1))

    # Won deals by month of close date, and Lost ones, over the last 12 months.
    month_key = func.strftime("%Y-%m", deals.c.close_date)
    won = {
        key: (count, value)
        for key, count, value in conn.execute(
            select(month_key, func.count(), func.sum(deals.c.value))
            .where(deals.c.stage == "won", window)
            .group_by(month_key)
        )
    }
    by_month: list[dict[str, Any]] = [
        {
            "month": m.strftime("%Y-%m"),
            "won": won.get(m.strftime("%Y-%m"), (0, 0))[0],
            "revenue": won.get(m.strftime("%Y-%m"), (0, 0))[1],
        }
        for m in months
    ]
    won_count = sum(m["won"] for m in by_month)
    lost_count = conn.execute(select(func.count()).where(deals.c.stage == "lost", window)).scalar_one()

    # Open deals.
    is_open = deals.c.stage.in_(OPEN_STAGES)
    stage_rows = {
        stage: (count, value, expected)
        for stage, count, value, expected in conn.execute(
            select(
                deals.c.stage,
                func.count(),
                func.sum(deals.c.value),
                func.sum(deals.c.value * deals.c.probability / 100.0),
            )
            .where(is_open)
            .group_by(deals.c.stage)
        )
    }
    late = conn.execute(select(func.count()).where(is_open, deals.c.close_date < today)).scalar_one()

    return {
        "today": today,
        "revenue": {
            "this_month": by_month[-1]["revenue"],
            "this_month_deals": by_month[-1]["won"],
            "last_month": by_month[-2]["revenue"],
            "last_month_name": months[-2].strftime("%B"),
        },
        "months": by_month,
        "win_rate": {
            "rate": 100 * won_count / (won_count + lost_count) if won_count + lost_count else None,
            "won": won_count,
            "lost": lost_count,
        },
        "open_pipeline": {
            "value": sum(r[1] for r in stage_rows.values()),
            "deals": sum(r[0] for r in stage_rows.values()),
            "late": late,
            "expected": sum(r[2] for r in stage_rows.values()),
        },
        "by_stage": [
            {"stage": s, "deals": stage_rows.get(s, (0, 0, 0))[0], "value": stage_rows.get(s, (0, 0, 0))[1]}
            for s in OPEN_STAGES
        ],
        "funnel": funnel(conn, config.local_midnight_utc(months[0])),
        "follow_ups": follow_ups(conn, today),
        "recent_activity": recent_activity(conn),
    }


def funnel(conn: Connection, since: datetime) -> list[dict]:
    """For deals created since `since`: the value and number that reached each stage from New
    to Won, counting stages a deal skipped and leaving Lost out."""
    reached = {
        stage: (count, value)
        for stage, count, value in conn.execute(
            select(deals.c.furthest_stage, func.count(), func.sum(deals.c.value))
            .where(deals.c.created_at >= since)
            .group_by(deals.c.furthest_stage)
        )
    }
    steps = []
    for i, stage in enumerate(FUNNEL_STAGES):
        later = FUNNEL_STAGES[i:]
        count = sum(reached.get(s, (0, 0))[0] for s in later)
        value = sum(reached.get(s, (0, 0))[1] for s in later)
        previous = steps[-1]["value"] if steps else None
        steps.append(
            {
                "stage": stage,
                "deals": count,
                "value": value,
                "share": (100 * value / previous if previous else None) if i else None,
            }
        )
    return steps


def follow_ups(conn: Connection, today: date) -> dict:
    """Follow-ups not done: overdue, and due today or in the next 7 days, oldest date first."""
    rows = conn.execute(
        _ENTRY.where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
        ).order_by(activities.c.follow_up_date, activities.c.happened_at, activities.c.id)
    ).mappings()
    overdue, upcoming = [], []
    for row in rows:
        due = row["follow_up_date"]
        group = "overdue" if due < today else "today" if due == today else "week"
        item = {**row, "group": group, "record": _record(row)}
        (overdue if group == "overdue" else upcoming).append(item)
    return {"overdue": overdue, "upcoming": upcoming}


def recent_activity(conn: Connection) -> list[dict]:
    rows = conn.execute(
        _ENTRY.order_by(activities.c.happened_at.desc(), activities.c.id.desc()).limit(RECENT_ENTRIES)
    ).mappings()
    return [{**row, "record": _record(row)} for row in rows]


@router.get("", response_model=Dashboard)
def dashboard_route(engine: EngineDep):
    with engine.connect() as conn:
        return dashboard(conn)
