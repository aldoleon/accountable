"""Organizations: routes, request and response models, queries, delete-impact counts and industries."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import AfterValidator, BaseModel
from sqlalchemy import Connection, delete, func, insert, select, update

from accountable import config, fields, listing
from accountable.db import EngineDep
from accountable.tables import OPEN_STAGES, contacts, deals, organizations

router = APIRouter(prefix="/api/organizations", tags=["organizations"])


def _with_scheme(website: str | None) -> str | None:
    if website and not re.match(r"^https?://", website, re.IGNORECASE):
        return f"https://{website}"
    return website


Name = Annotated[str | None, fields.text(200, "Enter a name")]
Website = Annotated[str | None, fields.text(500), AfterValidator(_with_scheme)]
Industry = Annotated[str | None, fields.text(100)]
Notes = Annotated[str | None, fields.text(5000)]


class OrganizationIn(BaseModel):
    name: Name = fields.required()
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class OrganizationPatch(BaseModel):
    name: Name = None
    website: Website = None
    industry: Industry = None
    notes: Notes = None


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_value: int
    created_at: datetime
    updated_at: datetime


class OrganizationContact(BaseModel):
    id: int
    name: str
    job_title: str | None
    email: str | None
    status: str


class OrganizationDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: int
    close_date: date
    late: bool
    days_late: int


class OrganizationDetail(Organization):
    contacts: list[OrganizationContact]
    deals: list[OrganizationDeal]


class OrganizationPage(BaseModel):
    items: list[Organization]
    total: int
    page: int
    page_size: int


class DeleteImpact(BaseModel):
    contacts: int
    deals: int


# Worked-out columns, each a subquery on the organization's own row.
_contact_count = (
    select(func.count())
    .where(contacts.c.organization_id == organizations.c.id)
    .correlate(organizations)
    .scalar_subquery()
)
_open_deal_count = (
    select(func.count())
    .where(deals.c.organization_id == organizations.c.id, deals.c.stage.in_(OPEN_STAGES))
    .correlate(organizations)
    .scalar_subquery()
)
_open_value = (
    select(func.coalesce(func.sum(deals.c.value), 0))
    .where(deals.c.organization_id == organizations.c.id, deals.c.stage.in_(OPEN_STAGES))
    .correlate(organizations)
    .scalar_subquery()
)

_ROW = select(
    organizations,
    _contact_count.label("contact_count"),
    _open_deal_count.label("open_deal_count"),
    _open_value.label("open_value"),
)

SORTS = {
    "name": organizations.c.name,
    "industry": organizations.c.industry,
    "website": organizations.c.website,
    "contact_count": _contact_count,
    "open_deal_count": _open_deal_count,
    "open_value": _open_value,
}
SEARCH = [organizations.c.name, organizations.c.website, organizations.c.industry]


def list_organizations(
    conn: Connection,
    *,
    q: str | None = None,
    sort: str = "name",
    direction: str = "asc",
    page: int = 1,
    page_size: int = listing.PAGE_SIZE,
) -> dict:
    return listing.page(
        conn,
        _ROW,
        q=q,
        search=SEARCH,
        sorts=SORTS,
        sort=sort,
        direction=direction,
        page_number=page,
        page_size=page_size,
        tiebreak=organizations.c.id,
    )


def get_organization(conn: Connection, organization_id: int) -> dict:
    row = conn.execute(_ROW.where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        raise fields.not_found("Organization")
    today = config.today()
    people = conn.execute(
        select(contacts.c.id, contacts.c.name, contacts.c.job_title, contacts.c.email, contacts.c.status)
        .where(contacts.c.organization_id == organization_id)
        .order_by(contacts.c.name, contacts.c.id)
    ).mappings()
    sales = conn.execute(
        select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.close_date)
        .where(deals.c.organization_id == organization_id)
        .order_by(deals.c.close_date.desc(), deals.c.id.desc())
    ).mappings()
    return {
        **row,
        "contacts": [dict(c) for c in people],
        "deals": [_with_late(dict(d), today) for d in sales],
    }


def _with_late(deal: dict, today: date) -> dict:
    late = deal["stage"] in OPEN_STAGES and deal["close_date"] < today
    return {**deal, "late": late, "days_late": (today - deal["close_date"]).days if late else 0}


def create_organization(conn: Connection, body: OrganizationIn) -> int:
    now = config.now()
    new_organization = insert(organizations).values(**body.model_dump(), created_at=now, updated_at=now)
    return conn.execute(new_organization.returning(organizations.c.id)).scalar_one()


def update_organization(conn: Connection, organization_id: int, body: OrganizationPatch) -> None:
    values = body.model_dump(exclude_unset=True)
    result = conn.execute(
        update(organizations).where(organizations.c.id == organization_id).values(**values, updated_at=config.now())
    )
    if result.rowcount == 0:
        raise fields.not_found("Organization")


def delete_impact(conn: Connection, organization_id: int) -> dict:
    _require(conn, organization_id)
    return {
        "contacts": conn.execute(
            select(func.count()).where(contacts.c.organization_id == organization_id)
        ).scalar_one(),
        "deals": conn.execute(select(func.count()).where(deals.c.organization_id == organization_id)).scalar_one(),
    }


def delete_organization(conn: Connection, organization_id: int) -> None:
    """Its contacts and deals stay, with no organization (the foreign keys set it to empty)."""
    result = conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    if result.rowcount == 0:
        raise fields.not_found("Organization")


def industries(conn: Connection) -> list[str]:
    rows = conn.execute(
        select(organizations.c.industry)
        .where(organizations.c.industry.is_not(None))
        .group_by(organizations.c.industry)
        .order_by(organizations.c.industry)
    )
    return [row[0] for row in rows]


def _require(conn: Connection, organization_id: int) -> None:
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if found is None:
        raise fields.not_found("Organization")


@router.get("", response_model=OrganizationPage)
def list_route(
    engine: EngineDep,
    q: str | None = None,
    sort: str = "name",
    dir: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = listing.PAGE_SIZE,
):
    with engine.connect() as conn:
        return list_organizations(conn, q=q, sort=sort, direction=dir, page=page, page_size=page_size)


@router.get("/industries", response_model=list[str])
def industries_route(engine: EngineDep):
    with engine.connect() as conn:
        return industries(conn)


@router.post("", response_model=OrganizationDetail, status_code=201)
def create_route(body: OrganizationIn, engine: EngineDep):
    with engine.begin() as conn:
        return get_organization(conn, create_organization(conn, body))


@router.get("/{organization_id}", response_model=OrganizationDetail)
def get_route(organization_id: int, engine: EngineDep):
    with engine.connect() as conn:
        return get_organization(conn, organization_id)


@router.patch("/{organization_id}", response_model=OrganizationDetail)
def update_route(organization_id: int, body: OrganizationPatch, engine: EngineDep):
    with engine.begin() as conn:
        update_organization(conn, organization_id, body)
        return get_organization(conn, organization_id)


@router.get("/{organization_id}/delete-impact", response_model=DeleteImpact)
def delete_impact_route(organization_id: int, engine: EngineDep):
    with engine.connect() as conn:
        return delete_impact(conn, organization_id)


@router.delete("/{organization_id}", status_code=204)
def delete_route(organization_id: int, engine: EngineDep):
    with engine.begin() as conn:
        delete_organization(conn, organization_id)
