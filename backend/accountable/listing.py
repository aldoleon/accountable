"""One function for the three tables' lists: search, sort and a page with its total."""

from __future__ import annotations

from collections.abc import Mapping, Sequence
from typing import Any, Literal

from sqlalchemy import ColumnElement, Connection, Select, func, or_

from accountable.fields import FieldErrors

PAGE_SIZE = 50
Direction = Literal["asc", "desc"]


def matching(query: Select, q: str | None, columns: Sequence[ColumnElement]) -> Select:
    """Rows where any of the columns contains the search, ignoring case.

    `%` and `_` in the search are plain characters, not wildcards.
    """
    term = (q or "").strip()
    if not term:
        return query
    return query.where(or_(*(column.icontains(term, autoescape=True) for column in columns)))


def page(
    conn: Connection,
    query: Select,
    *,
    q: str | None,
    search: Sequence[ColumnElement],
    sorts: Mapping[str, ColumnElement],
    sort: str,
    direction: str,
    page_number: int,
    page_size: int,
    tiebreak: ColumnElement,
) -> dict[str, Any]:
    """One page of `query`, searched and sorted, with the total that match.

    `sorts` names the columns this list may be sorted by, including worked-out
    ones such as a count or a sum.
    """
    if sort not in sorts:
        raise FieldErrors({"sort": f"Sort by one of: {', '.join(sorts)}"})
    if direction not in ("asc", "desc"):
        raise FieldErrors({"dir": "Sort asc or desc"})

    query = matching(query, q, search)
    count = query.with_only_columns(func.count(), maintain_column_froms=True).order_by(None)
    total = conn.execute(count).scalar_one()

    key = sorts[sort]
    ascending = direction == "asc"
    order = (key.asc() if ascending else key.desc()).nulls_last()
    rows = conn.execute(
        query.order_by(order, tiebreak.asc() if ascending else tiebreak.desc())
        .limit(page_size)
        .offset((page_number - 1) * page_size)
    ).mappings()
    return {
        "items": [dict(row) for row in rows],
        "total": total,
        "page": page_number,
        "page_size": page_size,
    }
