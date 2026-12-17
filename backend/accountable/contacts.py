"""Contacts: routes, request and response models, queries, status counts and delete-impact counts."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated, Literal

from fastapi import APIRouter, Query
from pydantic import AfterValidator, BaseModel
from sqlalchemy import Connection, case, delete, func, insert, select, update

from accountable import config, fields, listing
from accountable.db import EngineDep
from accountable.tables import OPEN_STAGES, STATUSES, activities, contacts, deals, organizations

router = APIRouter(prefix="/api/contacts", tags=["contacts"])

EMAIL_MESSAGE = "Enter an email address like name@company.com"


def _looks_like_email(email: str | None) -> str | None:
    if email is not None and not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s.]+", email):
        raise fields.invalid(EMAIL_MESSAGE)
    return email


Name = Annotated[str | None, fields.text(200, "Enter a name")]
Email = Annotated[str | None, fields.text(320), AfterValidator(_looks_like_email)]
Phone = Annotated[str | None, fields.text(50)]
JobTitle = Annotated[str | None, fields.text(200)]
OrganizationId = Annotated[int | None, fields.record_id("Pick an organization from the list")]
Status = Annotated[str | None, fields.choice(STATUSES, "Pick Lead, Qualified or Customer")]


class ContactIn(BaseModel):
    name: Name = fields.required()
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: OrganizationId = None
    status: Status = "lead"


class ContactPatch(BaseModel):
    name: Name = None
    email: Email = None
    phone: Phone = None
    job_title: JobTitle = None
    organization_id: OrganizationId = None
    status: Status = None


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: str
    created_at: datetime
    updated_at: datetime


class ContactDeal(BaseModel):
    id: int
    name: str
    stage: str
    value: int
    close_date: date
    late: bool
    days_late: int


class ContactDetail(Contact):
    deals: list[ContactDeal]


class StatusCounts(BaseModel):
    all: int
    lead: int
    qualified: int
    customer: int


class ContactPage(BaseModel):
    items: list[Contact]
    total: int
    page: int
    page_size: int
    counts: StatusCounts


class DeleteImpact(BaseModel):
    deals: int
    activities: int


_ROW = select(contacts, organizations.c.name.label("organization_name")).outerjoin(
    organizations, contacts.c.organization_id == organizations.c.id
)
_STATUS_ORDER = case({s: i for i, s in enumerate(STATUSES)}, value=contacts.c.status)

SORTS = {
    "name": contacts.c.name,
    "organization": organizations.c.name,
    "job_title": contacts.c.job_title,
    "email": contacts.c.email,
    "phone": contacts.c.phone,
    "status": _STATUS_ORDER,
}
SEARCH = [contacts.c.name, contacts.c.email, contacts.c.phone, contacts.c.job_title, organizations.c.name]


def list_contacts(
    conn: Connection,
    *,
    q: str | None = None,
    status: str | None = None,
    sort: str = "name",
    direction: str = "asc",
    page: int = 1,
    page_size: int = listing.PAGE_SIZE,
) -> dict:
    if status is not None and status not in STATUSES:
        raise fields.FieldErrors({"status": "Filter by lead, qualified or customer"})
    query = _ROW.where(contacts.c.status == status) if status else _ROW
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
        tiebreak=contacts.c.id,
    )
    return {**result, "counts": status_counts(conn, q)}


def status_counts(conn: Connection, q: str | None = None) -> dict[str, int]:
    """How many contacts match the search at each status, for the filter buttons."""
    query = listing.matching(
        select(contacts.c.status, func.count())
        .outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
        .group_by(contacts.c.status),
        q,
        SEARCH,
    )
    counts = {status: 0 for status in STATUSES}
    counts.update({status: n for status, n in conn.execute(query)})
    return {"all": sum(counts.values()), **counts}


def get_contact(conn: Connection, contact_id: int) -> dict:
    row = conn.execute(_ROW.where(contacts.c.id == contact_id)).mappings().first()
    if row is None:
        raise fields.not_found("Contact")
    today = config.today()
    rows = conn.execute(
        select(deals.c.id, deals.c.name, deals.c.stage, deals.c.value, deals.c.close_date)
        .where(deals.c.contact_id == contact_id)
        .order_by(deals.c.close_date.desc(), deals.c.id.desc())
    ).mappings()
    their_deals = []
    for deal in rows:
        late = deal["stage"] in OPEN_STAGES and deal["close_date"] < today
        their_deals.append({**deal, "late": late, "days_late": (today - deal["close_date"]).days if late else 0})
    return {**row, "deals": their_deals}


def _check_organization(conn: Connection, organization_id: int | None) -> None:
    if organization_id is None:
        return
    found = conn.execute(select(organizations.c.id).where(organizations.c.id == organization_id)).first()
    if found is None:
        raise fields.FieldErrors({"organization_id": "Pick an organization from the list"})


def create_contact(conn: Connection, body: ContactIn) -> int:
    _check_organization(conn, body.organization_id)
    now = config.now()
    values = body.model_dump()
    values["status"] = values["status"] or "lead"
    new_contact = insert(contacts).values(**values, created_at=now, updated_at=now)
    return conn.execute(new_contact.returning(contacts.c.id)).scalar_one()


def update_contact(conn: Connection, contact_id: int, body: ContactPatch) -> None:
    values = body.model_dump(exclude_unset=True)
    if "status" in values and values["status"] is None:
        raise fields.FieldErrors({"status": "Pick Lead, Qualified or Customer"})
    _check_organization(conn, values.get("organization_id"))
    result = conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**values, updated_at=config.now()))
    if result.rowcount == 0:
        raise fields.not_found("Contact")


def delete_impact(conn: Connection, contact_id: int) -> dict:
    if conn.execute(select(contacts.c.id).where(contacts.c.id == contact_id)).first() is None:
        raise fields.not_found("Contact")
    return {
        "deals": conn.execute(select(func.count()).where(deals.c.contact_id == contact_id)).scalar_one(),
        "activities": conn.execute(select(func.count()).where(activities.c.contact_id == contact_id)).scalar_one(),
    }


def delete_contact(conn: Connection, contact_id: int) -> None:
    """Their deals stay with no main contact; the activities logged on them go with them."""
    result = conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    if result.rowcount == 0:
        raise fields.not_found("Contact")


@router.get("", response_model=ContactPage)
def list_route(
    engine: EngineDep,
    q: str | None = None,
    status: str | None = None,
    sort: str = "name",
    dir: Literal["asc", "desc"] = "asc",
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = listing.PAGE_SIZE,
):
    with engine.connect() as conn:
        return list_contacts(conn, q=q, status=status or None, sort=sort, direction=dir, page=page, page_size=page_size)


@router.post("", response_model=ContactDetail, status_code=201)
def create_route(body: ContactIn, engine: EngineDep):
    with engine.begin() as conn:
        return get_contact(conn, create_contact(conn, body))


@router.get("/{contact_id}", response_model=ContactDetail)
def get_route(contact_id: int, engine: EngineDep):
    with engine.connect() as conn:
        return get_contact(conn, contact_id)


@router.patch("/{contact_id}", response_model=ContactDetail)
def update_route(contact_id: int, body: ContactPatch, engine: EngineDep):
    with engine.begin() as conn:
        update_contact(conn, contact_id, body)
        return get_contact(conn, contact_id)


@router.get("/{contact_id}/delete-impact", response_model=DeleteImpact)
def delete_impact_route(contact_id: int, engine: EngineDep):
    with engine.connect() as conn:
        return delete_impact(conn, contact_id)


@router.delete("/{contact_id}", status_code=204)
def delete_route(contact_id: int, engine: EngineDep):
    with engine.begin() as conn:
        delete_contact(conn, contact_id)
