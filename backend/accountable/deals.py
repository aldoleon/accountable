"""Deals: routes, request and response models, queries, stage counts, and the stage rules.

The stage rules live here and only here: `apply_stage_change` is called by deal
updates, by the pipeline's move, and (for the customer rule) by creating a deal
at Won.
"""

from __future__ import annotations

from datetime import date, datetime, timedelta
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import BaseModel
from sqlalchemy import Connection, case, delete, func, insert, select, update

from accountable import config, fields, listing
from accountable.db import EngineDep
from accountable.tables import (
    CLOSED_STAGES,
    OPEN_STAGES,
    STAGES,
    activities,
    contacts,
    deals,
    organizations,
)

router = APIRouter(prefix="/api/deals", tags=["deals"])

# The stage rules (spec 1.3).
STAGE_NAMES = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}
USUAL_PROBABILITY = {"new": 10, "qualified": 25, "proposal": 50, "negotiation": 75, "won": 100, "lost": 0}
FUNNEL_STAGES = STAGES[:5]
DAYS_TO_CLOSE = 30
MAX_VALUE = 1_000_000_000


def furthest(current: str, stage: str) -> str:
    """The later of two stages from New to Won. Lost doesn't count."""
    if stage == "lost":
        return current
    return max(current, stage, key=STAGES.index)


def is_late(stage: str, close_date: date, today: date) -> bool:
    """Open, with a close date before today."""
    return stage in OPEN_STAGES and close_date < today


def days_late(stage: str, close_date: date, today: date) -> int:
    return (today - close_date).days if is_late(stage, close_date, today) else 0


def top_position(conn: Connection, stage: str) -> int:
    """One less than the column's lowest position, so a deal lands at the top without renumbering."""
    lowest = conn.execute(select(func.min(deals.c.position)).where(deals.c.stage == stage)).scalar()
    return 0 if lowest is None else lowest - 1


def make_customer(conn: Connection, contact_id: int | None) -> None:
    """A won deal's main contact becomes a customer. Status never goes down by itself."""
    if contact_id is None:
        return
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id, contacts.c.status != "customer")
        .values(status="customer", updated_at=config.now())
    )


def stage_change_text(from_stage: str, to_stage: str) -> str:
    return f"Moved from {STAGE_NAMES[from_stage]} to {STAGE_NAMES[to_stage]}"


def apply_stage_change(
    conn: Connection,
    deal_id: int,
    to_stage: str,
    *,
    probability: int | None = None,
    close_date: date | None = None,
    to_top: bool = True,
) -> None:
    """Moves a deal to another stage, with every rule that goes with it.

    - the probability becomes the stage's usual one, unless one is sent
    - the close date becomes today for Won or Lost, unless one is sent
    - the main contact becomes a customer on Won
    - a stage-change entry goes in the deal's timeline
    - the furthest stage moves on
    - the deal goes to the top of its new column, unless the caller places it
    """
    deal = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().first()
    if deal is None:
        raise fields.not_found("Deal")
    from_stage = deal["stage"]
    if to_stage == from_stage:
        return
    now = config.now()
    values: dict = {
        "stage": to_stage,
        "probability": USUAL_PROBABILITY[to_stage] if probability is None else probability,
        "furthest_stage": furthest(deal["furthest_stage"], to_stage),
        "updated_at": now,
    }
    if close_date is not None:
        values["close_date"] = close_date
    elif to_stage in CLOSED_STAGES:
        values["close_date"] = config.today()
    if to_top:
        values["position"] = top_position(conn, to_stage)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if to_stage == "won":
        make_customer(conn, deal["contact_id"])
    conn.execute(
        insert(activities).values(
            type="stage_change",
            deal_id=deal_id,
            description=stage_change_text(from_stage, to_stage),
            from_stage=from_stage,
            to_stage=to_stage,
            happened_at=now,
            done=False,
            created_at=now,
            updated_at=now,
        )
    )


# Request and response models.

Name = Annotated[str | None, fields.text(200, "Enter a name")]
OrganizationId = Annotated[int | None, fields.record_id("Pick an organization from the list")]
ContactId = Annotated[int | None, fields.record_id("Pick a contact from the list")]
Stage = Annotated[str | None, fields.choice(STAGES, "Pick a stage")]
Value = Annotated[int | None, fields.whole_number(0, MAX_VALUE, "Enter a value from $0 to $1,000,000,000")]
Probability = Annotated[int | None, fields.whole_number(0, 100, "Enter a probability from 0 to 100", optional=True)]
CloseDate = Annotated[date | None, fields.a_date("Enter a close date", required=False)]


class DealIn(BaseModel):
    name: Name = fields.required()
    organization_id: OrganizationId = None
    contact_id: ContactId = None
    stage: Stage = "new"
    value: Value = fields.required()
    probability: Probability = None
    close_date: CloseDate = None


class DealPatch(BaseModel):
    name: Name = None
    organization_id: OrganizationId = None
    contact_id: ContactId = None
    stage: Stage = None
    value: Value = None
    probability: Probability = None
    close_date: CloseDate = None


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    contact_id: int | None
    contact_name: str | None
    stage: str
    value: int
    probability: int
    expected: float
    close_date: date
    late: bool
    days_late: int
    created_at: datetime
    updated_at: datetime


class DealDetail(Deal):
    contact_status: str | None
    furthest_stage: str
    position: int


class StageCounts(BaseModel):
    all: int
    open: int
    won: int
    lost: int


class DealPage(BaseModel):
    items: list[Deal]
    total: int
    page: int
    page_size: int
    counts: StageCounts


class DeleteImpact(BaseModel):
    activities: int
    stage_changes: int


_EXPECTED = deals.c.value * deals.c.probability / 100.0
_ROW = (
    select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
        contacts.c.status.label("contact_status"),
        _EXPECTED.label("expected"),
    )
    .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
    .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
)
_STAGE_ORDER = case({s: i for i, s in enumerate(STAGES)}, value=deals.c.stage)
STAGE_FILTERS = {"open": OPEN_STAGES, "won": ("won",), "lost": ("lost",)}

SORTS = {
    "name": deals.c.name,
    "organization": organizations.c.name,
    "contact": contacts.c.name,
    "stage": _STAGE_ORDER,
    "value": deals.c.value,
    "probability": deals.c.probability,
    "expected": _EXPECTED,
    "close_date": deals.c.close_date,
}
SEARCH = [deals.c.name, organizations.c.name, contacts.c.name]


def _with_late(row, today: date) -> dict:
    deal = dict(row)
    deal["late"] = is_late(deal["stage"], deal["close_date"], today)
    deal["days_late"] = days_late(deal["stage"], deal["close_date"], today)
    return deal


def list_deals(
    conn: Connection,
    *,
    q: str | None = None,
    stage: str | None = None,
    sort: str = "name",
    direction: str = "asc",
    page: int = 1,
    page_size: int = listing.PAGE_SIZE,
) -> dict:
    if stage is not None and stage not in STAGE_FILTERS:
        raise fields.FieldErrors({"stage": "Filter by open, won or lost"})
    query = _ROW.where(deals.c.stage.in_(STAGE_FILTERS[stage])) if stage else _ROW
    result = listing.page(
        conn,
        query,
        q=q,
        search=SEARCH,
        sorts=SORTS,
        sort=sort,
        direction=direction,
        page_number=page,
        page_size=page_size,
        tiebreak=deals.c.id,
    )
    today = config.today()
    result["items"] = [_with_late(row, today) for row in result["items"]]
    return {**result, "counts": stage_counts(conn, q)}


def stage_counts(conn: Connection, q: str | None = None) -> dict[str, int]:
    """How many deals match the search, open, won and lost, for the filter buttons."""
    query = listing.matching(
        select(deals.c.stage, func.count())
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .outerjoin(contacts, deals.c.contact_id == contacts.c.id)
        .group_by(deals.c.stage),
        q,
        SEARCH,
    )
    by_stage = dict(conn.execute(query).all())
    counts = {name: sum(by_stage.get(s, 0) for s in stages) for name, stages in STAGE_FILTERS.items()}
    return {"all": sum(by_stage.values()), **counts}


def get_deal(conn: Connection, deal_id: int) -> dict:
    row = conn.execute(_ROW.where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise fields.not_found("Deal")
    return _with_late(row, config.today())


def _check_links(conn: Connection, values: dict) -> None:
    errors = {}
    organization_id = values.get("organization_id")
    if (
        organization_id is not None
        and conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first() is None
    ):
        errors["organization_id"] = "Pick an organization from the list"
    contact_id = values.get("contact_id")
    if (
        contact_id is not None
        and conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None
    ):
        errors["contact_id"] = "Pick a contact from the list"
    if errors:
        raise fields.FieldErrors(errors)


def create_deal(conn: Connection, body: DealIn) -> int:
    """A new deal: the stage's usual probability, a close date 30 days ahead (today for
    Won or Lost), the top of its column, and a customer if it starts at Won."""
    _check_links(conn, body.model_dump())
    stage = body.stage or "new"
    today = config.today()
    now = config.now()
    if body.close_date is not None:
        close_date = body.close_date
    else:
        close_date = today if stage in CLOSED_STAGES else today + timedelta(days=DAYS_TO_CLOSE)
    deal_id = conn.execute(
        insert(deals)
        .values(
            name=body.name,
            organization_id=body.organization_id,
            contact_id=body.contact_id,
            stage=stage,
            value=body.value,
            probability=USUAL_PROBABILITY[stage] if body.probability is None else body.probability,
            close_date=close_date,
            position=top_position(conn, stage),
            furthest_stage=furthest("new", stage),
            created_at=now,
            updated_at=now,
        )
        .returning(deals.c.id)
    ).scalar_one()
    if stage == "won":
        make_customer(conn, body.contact_id)
    return deal_id


def update_deal(conn: Connection, deal_id: int, body: DealPatch) -> None:
    """Saves the fields sent. A new stage goes through `apply_stage_change`, which keeps a
    probability or close date sent with it and fills in the ones left out."""
    values = body.model_dump(exclude_unset=True)
    for required, message in (
        ("name", "Enter a name"),
        ("value", "Enter a value from $0 to $1,000,000,000"),
        ("stage", "Pick a stage"),
        ("probability", "Enter a probability from 0 to 100"),
        ("close_date", "Enter a close date"),
    ):
        if required in values and values[required] is None:
            raise fields.FieldErrors({required: message})
    current = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar()
    if current is None:
        raise fields.not_found("Deal")
    _check_links(conn, values)

    stage = values.pop("stage", current)
    if stage != current:
        probability = values.pop("probability", None)
        close_date = values.pop("close_date", None)
        # The other fields first, so a main contact changed in the same save is the one made a customer.
        if values:
            conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, updated_at=config.now()))
        apply_stage_change(conn, deal_id, stage, probability=probability, close_date=close_date)
    elif values:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(**values, updated_at=config.now()))


def delete_impact(conn: Connection, deal_id: int) -> dict:
    if conn.execute(select(deals.c.id).where(deals.c.id == deal_id)).first() is None:
        raise fields.not_found("Deal")
    on_deal = activities.c.deal_id == deal_id
    total = conn.execute(select(func.count()).where(on_deal)).scalar_one()
    stage_changes = conn.execute(select(func.count()).where(on_deal, activities.c.type == "stage_change")).scalar_one()
    return {"activities": total, "stage_changes": stage_changes}


def delete_deal(conn: Connection, deal_id: int) -> None:
    """Its activities and stage changes go with it. Its contact's status stays as it is."""
    result = conn.execute(delete(deals).where(deals.c.id == deal_id))
    if result.rowcount == 0:
        raise fields.not_found("Deal")


@router.get("", response_model=DealPage)
def list_route(
    engine: EngineDep,
    q: str | None = None,
    stage: str | None = None,
    sort: str = "name",
    dir: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = listing.PAGE_SIZE,
):
    with engine.connect() as conn:
        return list_deals(conn, q=q, stage=stage or None, sort=sort, direction=dir, page=page, page_size=page_size)


@router.post("", response_model=DealDetail, status_code=201)
def create_route(body: DealIn, engine: EngineDep):
    with engine.begin() as conn:
        return get_deal(conn, create_deal(conn, body))


@router.get("/{deal_id}", response_model=DealDetail)
def get_route(deal_id: int, engine: EngineDep):
    with engine.connect() as conn:
        return get_deal(conn, deal_id)


@router.patch("/{deal_id}", response_model=DealDetail)
def update_route(deal_id: int, body: DealPatch, engine: EngineDep):
    with engine.begin() as conn:
        update_deal(conn, deal_id, body)
        return get_deal(conn, deal_id)


@router.get("/{deal_id}/delete-impact", response_model=DeleteImpact)
def delete_impact_route(deal_id: int, engine: EngineDep):
    with engine.connect() as conn:
        return delete_impact(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def delete_route(deal_id: int, engine: EngineDep):
    with engine.begin() as conn:
        delete_deal(conn, deal_id)
