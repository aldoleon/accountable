"""Field rules shared by the request models, and the two errors the API returns.

Each rule runs before Pydantic's own checks and raises the message the screen
shows under the field, such as "Enter a name".
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Any

from fastapi import HTTPException
from pydantic import BeforeValidator, Field
from pydantic_core import PydanticCustomError


class FieldErrors(Exception):
    """A 422 with a message for each field: {"errors": {"field": "message"}}."""

    def __init__(self, errors: dict[str, str]):
        super().__init__(errors)
        self.errors = errors


def not_found(what: str) -> HTTPException:
    return HTTPException(status_code=404, detail=f"{what} not found")


def invalid(message: str) -> PydanticCustomError:
    """What a field rule raises: Pydantic reports it with `message` as it stands."""
    return PydanticCustomError("invalid", "{message}", {"message": message})


def text(max_length: int, required: str | None = None) -> BeforeValidator:
    """Trimmed text. Empty becomes None, or the `required` message when it's required."""

    def check(value: Any) -> str | None:
        if value is None or (isinstance(value, str) and not value.strip()):
            if required:
                raise invalid(required)
            return None
        if not isinstance(value, str):
            raise invalid(required or "Enter text")
        value = value.strip()
        if len(value) > max_length:
            raise invalid(f"Use {max_length:,} characters or fewer")
        return value

    return BeforeValidator(check)


def whole_number(low: int, high: int, message: str, optional: bool = False) -> BeforeValidator:
    def check(value: Any) -> int | None:
        if optional and (value is None or value == ""):
            return None
        if isinstance(value, bool):
            raise invalid(message)
        if isinstance(value, float) and value.is_integer():
            value = int(value)
        if isinstance(value, str) and value.strip().lstrip("-").isdigit():
            value = int(value.strip())
        if not isinstance(value, int) or not low <= value <= high:
            raise invalid(message)
        return value

    return BeforeValidator(check)


def choice(values: tuple[str, ...], message: str) -> BeforeValidator:
    def check(value: Any) -> str:
        if value not in values:
            raise invalid(message)
        return value

    return BeforeValidator(check)


def a_date(message: str, required: bool = True) -> BeforeValidator:
    def check(value: Any) -> date | None:
        if value is None or value == "":
            if required:
                raise invalid(message)
            return None
        if isinstance(value, date) and not isinstance(value, datetime):
            return value
        try:
            return date.fromisoformat(str(value))
        except ValueError:
            raise invalid(message) from None

    return BeforeValidator(check)


def a_time(message: str) -> BeforeValidator:
    def check(value: Any) -> datetime:
        if isinstance(value, datetime):
            parsed = value
        else:
            try:
                parsed = datetime.fromisoformat(str(value))
            except ValueError:
                raise invalid(message) from None
        if parsed.tzinfo is None:
            raise invalid(message)
        return parsed

    return BeforeValidator(check)


def record_id(message: str) -> BeforeValidator:
    """An optional link to another record: None, or a whole number."""

    def check(value: Any) -> int | None:
        if value is None or value == "":
            return None
        if isinstance(value, bool) or not isinstance(value, int) or value < 1:
            raise invalid(message)
        return value

    return BeforeValidator(check)


def required(**kwargs) -> Any:
    """A field the create models check even when it's left out, with its own message."""
    return Field(default=None, validate_default=True, **kwargs)
