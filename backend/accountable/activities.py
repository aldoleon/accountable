"""Activities, and the three timelines (deal, contact and organization).

Timelines list entries newest first by their "when", and page by a cursor of the
last entry's time and id, so entries added meanwhile don't shift later pages.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import ColumnElement, Connection, and_, delete, insert, or_, select, update

from accountable import config, fields
from accountable.db import EngineDep
from accountable.tables import activities, contacts, deals, organizations

router = APIRouter(prefix="/api", tags=["activities"])

LOGGED_TYPES = ("note", "call", "email")
TIMELINE_PAGE = 50
# A little leeway for the browser's clock running ahead of this one.
CLOCK_LEEWAY = timedelta(minutes=2)

ActivityType = Annotated[str | None, fields.choice(LOGGED_TYPES, "Pick note, call or email")]
Description = Annotated[str | None, fields.text(5000, "Enter a description")]
When = Annotated[datetime | None, fields.a_time("Enter a date and time")]
FollowUp = Annotated[date | None, fields.a_date("Enter a follow-up date", required=False)]
RecordId = Annotated[int | None, fields.record_id("Pick a record")]


class ActivityIn(BaseModel):
    type: ActivityType = fields.required()
    contact_id: RecordId = None
    deal_id: RecordId = None
    description: Description = fields.required()
    happened_at: When = None
    follow_up_date: FollowUp = None
    done: bool = False


class ActivityPatch(BaseModel):
    type: ActivityType = None
    description: Description = None
    happened_at: When = None
    follow_up_date: FollowUp = None
    done: bool | None = None


class Record(BaseModel):
    kind: Literal["contact", "deal"]
    id: int
    name: str


class Entry(BaseModel):
    id: int
    type: str
    description: str | None
    from_stage: str | None
    to_stage: str | None
    happened_at: datetime
    follow_up_date: date | None
    done: bool
    record: Record


class Timeline(BaseModel):
    items: list[Entry]
    next_cursor: str | None


_ENTRY = (
    select(
        activities,
        contacts.c.name.label("contact_name"),
        deals.c.name.label("deal_name"),
    )
    .outerjoin(contacts, activities.c.contact_id == contacts.c.id)
    .outerjoin(deals, activities.c.deal_id == deals.c.id)
)


def _entry(row) -> dict:
    entry = dict(row)
    if entry["deal_id"] is not None:
        entry["record"] = {"kind": "deal", "id": entry["deal_id"], "name": entry["deal_name"]}
    else:
        entry["record"] = {"kind": "contact", "id": entry["contact_id"], "name": entry["contact_name"]}
    return entry


def get_activity(conn: Connection, activity_id: int) -> dict:
    row = conn.execute(_ENTRY.where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise fields.not_found("Activity")
    return _entry(row)


def _check_when(happened_at: datetime) -> None:
    if happened_at > config.now() + CLOCK_LEEWAY:
        raise fields.FieldErrors({"happened_at": "Pick a time that has already happened"})


def create_activity(conn: Connection, body: ActivityIn) -> int:
    if (body.contact_id is None) == (body.deal_id is None):
        raise fields.FieldErrors({"record": "Log it on one contact or one deal"})
    if (
        body.contact_id is not None
        and conn.execute(select(contacts.c.id).where(contacts.c.id == body.contact_id)).first() is None
    ):
        raise fields.FieldErrors({"contact_id": "Pick a contact that exists"})
    if body.deal_id is not None and conn.execute(select(deals.c.id).where(deals.c.id == body.deal_id)).first() is None:
        raise fields.FieldErrors({"deal_id": "Pick a deal that exists"})
    if body.done and body.follow_up_date is None:
        raise fields.FieldErrors({"done": "Add a follow-up date first"})
    now = config.now()
    happened_at = body.happened_at or now
    _check_when(happened_at)
    return conn.execute(
        insert(activities)
        .values(
            type=body.type,
            contact_id=body.contact_id,
            deal_id=body.deal_id,
            description=body.description,
            happened_at=happened_at,
            follow_up_date=body.follow_up_date,
            done=body.done,
            created_at=now,
            updated_at=now,
        )
        .returning(activities.c.id)
    ).scalar_one()


def _logged(conn: Connection, activity_id: int) -> dict:
    """An activity that can be edited or deleted: anything but a stage change."""
    row = conn.execute(select(activities).where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise fields.not_found("Activity")
    if row["type"] == "stage_change":
        raise fields.FieldErrors({"activity": "Stage changes can't be edited or deleted"})
    return dict(row)


def update_activity(conn: Connection, activity_id: int, body: ActivityPatch) -> None:
    current = _logged(conn, activity_id)
    values = body.model_dump(exclude_unset=True)
    for name, message in (
        ("type", "Pick note, call or email"),
        ("description", "Enter a description"),
        ("happened_at", "Enter a date and time"),
        ("done", "Choose done or not done"),
    ):
        if name in values and values[name] is None:
            raise fields.FieldErrors({name: message})
    if "happened_at" in values:
        _check_when(values["happened_at"])
    follow_up = values.get("follow_up_date", current["follow_up_date"])
    if follow_up is None:
        if values.get("done"):
            raise fields.FieldErrors({"done": "Add a follow-up date first"})
        values["done"] = False
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**values, updated_at=config.now()))


def delete_activity(conn: Connection, activity_id: int) -> None:
    _logged(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))


# Timelines.


def deal_entries(deal_id: int) -> ColumnElement[bool]:
    return activities.c.deal_id == deal_id


def contact_entries(contact_id: int) -> ColumnElement[bool]:
    """Their activities, and those of the deals where they're the main contact now."""
    return or_(
        activities.c.contact_id == contact_id,
        activities.c.deal_id.in_(select(deals.c.id).where(deals.c.contact_id == contact_id)),
    )


def organization_entries(organization_id: int) -> ColumnElement[bool]:
    """Its contacts' activities, and its deals' activities and stage changes."""
    return or_(
        activities.c.contact_id.in_(select(contacts.c.id).where(contacts.c.organization_id == organization_id)),
        activities.c.deal_id.in_(select(deals.c.id).where(deals.c.organization_id == organization_id)),
    )


def encode_cursor(happened_at: datetime, activity_id: int) -> str:
    return f"{happened_at.isoformat()}_{activity_id}"


def decode_cursor(cursor: str) -> tuple[datetime, int]:
    try:
        when, activity_id = cursor.rsplit("_", 1)
        happened_at = datetime.fromisoformat(when)
        if happened_at.tzinfo is None:
            raise ValueError
        return happened_at, int(activity_id)
    except ValueError:
        raise fields.FieldErrors({"before": "Use the cursor from the last page"}) from None


def timeline(
    conn: Connection, where: ColumnElement[bool], before: str | None = None, limit: int = TIMELINE_PAGE
) -> dict:
    query = _ENTRY.where(where)
    if before:
        happened_at, activity_id = decode_cursor(before)
        query = query.where(
            or_(
                activities.c.happened_at < happened_at,
                and_(activities.c.happened_at == happened_at, activities.c.id < activity_id),
            )
        )
    rows = (
        conn.execute(query.order_by(activities.c.happened_at.desc(), activities.c.id.desc()).limit(limit + 1))
        .mappings()
        .all()
    )
    items = [_entry(row) for row in rows[:limit]]
    more = len(rows) > limit
    next_cursor = encode_cursor(items[-1]["happened_at"], items[-1]["id"]) if more and items else None
    return {"items": items, "next_cursor": next_cursor}


def _require(conn: Connection, table, record_id: int, what: str) -> None:
    if conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is None:
        raise fields.not_found(what)


Before = Annotated[str | None, Query()]
Limit = Annotated[int, Query(ge=1, le=100)]


@router.get("/deals/{deal_id}/timeline", response_model=Timeline)
def deal_timeline_route(deal_id: int, engine: EngineDep, before: Before = None, limit: Limit = TIMELINE_PAGE):
    with engine.connect() as conn:
        _require(conn, deals, deal_id, "Deal")
        return timeline(conn, deal_entries(deal_id), before, limit)


@router.get("/contacts/{contact_id}/timeline", response_model=Timeline)
def contact_timeline_route(contact_id: int, engine: EngineDep, before: Before = None, limit: Limit = TIMELINE_PAGE):
    with engine.connect() as conn:
        _require(conn, contacts, contact_id, "Contact")
        return timeline(conn, contact_entries(contact_id), before, limit)


@router.get("/organizations/{organization_id}/timeline", response_model=Timeline)
def organization_timeline_route(
    organization_id: int, engine: EngineDep, before: Before = None, limit: Limit = TIMELINE_PAGE
):
    with engine.connect() as conn:
        _require(conn, organizations, organization_id, "Organization")
        return timeline(conn, organization_entries(organization_id), before, limit)


@router.post("/activities", response_model=Entry, status_code=201)
def create_route(body: ActivityIn, engine: EngineDep):
    with engine.begin() as conn:
        return get_activity(conn, create_activity(conn, body))


@router.patch("/activities/{activity_id}", response_model=Entry)
def update_route(activity_id: int, body: ActivityPatch, engine: EngineDep):
    with engine.begin() as conn:
        update_activity(conn, activity_id, body)
        return get_activity(conn, activity_id)


@router.delete("/activities/{activity_id}", status_code=204)
def delete_route(activity_id: int, engine: EngineDep):
    with engine.begin() as conn:
        delete_activity(conn, activity_id)
