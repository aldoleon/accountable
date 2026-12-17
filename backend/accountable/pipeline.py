"""The pipeline board's cards and totals, and moving a card (POST /api/deals/{id}/move).

The board holds every open deal, and the Won and Lost deals with a close date in
the last 90 days or later, each column in its cards' order. A move puts the card
in its column after `after_id` (or at the top), renumbering the whole column in
one transaction, hidden older Won and Lost cards included, so they keep their order.
"""

from __future__ import annotations

from datetime import date, timedelta
from typing import Annotated, Any

from fastapi import APIRouter
from pydantic import BaseModel
from sqlalchemy import Connection, and_, bindparam, or_, select, update

from accountable import config, fields
from accountable.db import EngineDep
from accountable.deals import STAGE_NAMES, apply_stage_change, days_late, is_late
from accountable.tables import CLOSED_STAGES, OPEN_STAGES, STAGES, deals, organizations

router = APIRouter(prefix="/api", tags=["pipeline"])

BOARD_DAYS = 90


class Card(BaseModel):
    id: int
    name: str
    organization_name: str | None
    stage: str
    value: int
    probability: int
    close_date: date
    late: bool
    days_late: int


class Column(BaseModel):
    stage: str
    cards: list[Card]
    count: int
    value: int
    expected: float


class Totals(BaseModel):
    open_value: int
    expected: float
    open_deals: int
    late: int


class Board(BaseModel):
    columns: list[Column]
    totals: Totals


class MoveIn(BaseModel):
    stage: Annotated[str, fields.choice(STAGES, "Pick a stage")] = fields.required()
    after_id: Annotated[int | None, fields.record_id("Pick a card to go after")] = None


def board(conn: Connection) -> dict:
    today = config.today()
    since = today - timedelta(days=BOARD_DAYS)
    rows = conn.execute(
        select(
            deals.c.id,
            deals.c.name,
            deals.c.stage,
            deals.c.value,
            deals.c.probability,
            deals.c.close_date,
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
        .where(or_(deals.c.stage.in_(OPEN_STAGES), and_(deals.c.stage.in_(CLOSED_STAGES), deals.c.close_date >= since)))
        .order_by(deals.c.position, deals.c.id)
    ).mappings()
    columns = {stage: [] for stage in STAGES}
    for row in rows:
        card = dict(row)
        card["late"] = is_late(card["stage"], card["close_date"], today)
        card["days_late"] = days_late(card["stage"], card["close_date"], today)
        columns[card["stage"]].append(card)

    result: list[dict[str, Any]] = []
    for stage, cards in columns.items():
        result.append(
            {
                "stage": stage,
                "cards": cards,
                "count": len(cards),
                "value": sum(c["value"] for c in cards),
                "expected": sum(c["value"] * c["probability"] / 100 for c in cards),
            }
        )
    open_columns = [c for c in result if c["stage"] in OPEN_STAGES]
    return {
        "columns": result,
        "totals": {
            "open_value": sum(c["value"] for c in open_columns),
            "expected": sum(c["expected"] for c in open_columns),
            "open_deals": sum(c["count"] for c in open_columns),
            "late": sum(card["late"] for c in open_columns for card in c["cards"]),
        },
    }


def move_deal(conn: Connection, deal_id: int, stage: str, after_id: int | None) -> None:
    """Moves a deal to `stage`, just below `after_id`, or to the top when that's empty.

    A move to another stage applies the same stage rules as an edit.
    """
    current = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar()
    if current is None:
        raise fields.not_found("Deal")
    if after_id is not None:
        after_stage = conn.execute(select(deals.c.stage).where(deals.c.id == after_id)).scalar()
        if after_id == deal_id or after_stage != stage:
            raise fields.FieldErrors({"after_id": f"Pick a card in the {STAGE_NAMES[stage]} column"})
    if stage != current:
        apply_stage_change(conn, deal_id, stage, to_top=False)

    column = conn.execute(
        select(deals.c.id, deals.c.position).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    ).all()
    order = [row.id for row in column if row.id != deal_id]
    order.insert(0 if after_id is None else order.index(after_id) + 1, deal_id)
    was = {row.id: row.position for row in column}
    changed = [{"deal": i, "place": n} for n, i in enumerate(order) if was.get(i) != n]
    if changed:
        conn.execute(
            update(deals).where(deals.c.id == bindparam("deal")).values(position=bindparam("place")),
            changed,
        )


@router.get("/pipeline", response_model=Board)
def board_route(engine: EngineDep):
    with engine.connect() as conn:
        return board(conn)


@router.post("/deals/{deal_id}/move", response_model=Card)
def move_route(deal_id: int, body: MoveIn, engine: EngineDep):
    with engine.begin() as conn:
        move_deal(conn, deal_id, body.stage, body.after_id)
        row = (
            conn.execute(
                select(
                    deals.c.id,
                    deals.c.name,
                    deals.c.stage,
                    deals.c.value,
                    deals.c.probability,
                    deals.c.close_date,
                    organizations.c.name.label("organization_name"),
                )
                .outerjoin(organizations, deals.c.organization_id == organizations.c.id)
                .where(deals.c.id == deal_id)
            )
            .mappings()
            .one()
        )
        today = config.today()
        return {
            **row,
            "late": is_late(row["stage"], row["close_date"], today),
            "days_late": days_late(row["stage"], row["close_date"], today),
        }
