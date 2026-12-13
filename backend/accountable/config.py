"""Settings from the environment, and the only code that knows today's date."""

from __future__ import annotations

import os
import time as _time
from datetime import date, datetime, time, timedelta, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
MIGRATIONS_DIR = REPO_ROOT / "backend" / "migrations"


def db_path() -> Path:
    """The SQLite file. ACCOUNTABLE_DB_PATH points at another one."""
    configured = os.environ.get("ACCOUNTABLE_DB_PATH")
    if configured:
        return Path(configured).resolve()
    return REPO_ROOT / "data" / "accountable.db"


def api_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_API_PORT", "8000"))


def _fixed_today() -> date | None:
    value = os.environ.get("ACCOUNTABLE_TODAY")
    return date.fromisoformat(value) if value else None


# With ACCOUNTABLE_TODAY set, now() starts at noon on that day and moves on with
# the real clock, so new entries still come out in order while the day stays fixed.
_started = _time.monotonic()


def today() -> date:
    """The computer's own date, unless ACCOUNTABLE_TODAY fixes it."""
    return _fixed_today() or date.today()


def now() -> datetime:
    """The current time in UTC, on the fixed day when ACCOUNTABLE_TODAY is set."""
    fixed = _fixed_today()
    if fixed is None:
        return datetime.now(timezone.utc)
    noon = datetime.combine(fixed, time(12, 0)).astimezone()
    return noon.astimezone(timezone.utc) + timedelta(seconds=_time.monotonic() - _started)


def local_midnight_utc(day: date) -> datetime:
    """The start of a local calendar day, in UTC, for comparing with stored times."""
    return datetime.combine(day, time(0, 0)).astimezone().astimezone(timezone.utc)
