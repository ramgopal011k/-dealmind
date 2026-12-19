from datetime import UTC, datetime
from decimal import Decimal

from pydantic import AliasChoices, BaseModel, ConfigDict, Field, field_serializer, field_validator


def utc_timestamp(value: datetime) -> datetime:
    # SQLite restores timestamps without a timezone. Writes are always in UTC.
    if value.tzinfo is None:
        return value.replace(tzinfo=UTC)
    return value.astimezone(UTC)


class DealCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    company_name: str = Field(
        min_length=1, max_length=200, validation_alias=AliasChoices("company_name", "company")
    )
    deal_value: Decimal = Field(
        ge=0, max_digits=12, decimal_places=2, validation_alias=AliasChoices("deal_value", "value")
    )
    stage: str = Field(min_length=1, max_length=80)
    status: str = Field(min_length=1, max_length=80)


class DealUpdate(BaseModel):
    """Partial update. Only fields present in the request body are applied."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    company_name: str | None = Field(
        default=None,
        min_length=1,
        max_length=200,
        validation_alias=AliasChoices("company_name", "company"),
    )
    deal_value: Decimal | None = Field(
        default=None,
        ge=0,
        max_digits=12,
        decimal_places=2,
        validation_alias=AliasChoices("deal_value", "value"),
    )
    stage: str | None = Field(default=None, min_length=1, max_length=80)
    status: str | None = Field(default=None, min_length=1, max_length=80)


class DealImport(BaseModel):
    model_config = ConfigDict(extra="forbid")

    deals: list[DealCreate] = Field(min_length=1, max_length=500)


class Deal(DealCreate):
    model_config = ConfigDict(extra="ignore")

    id: int
    created_at: datetime

    _normalize_timestamp = field_validator("created_at")(utc_timestamp)

    @field_serializer("deal_value", when_used="json")
    def serialize_deal_value(self, value: Decimal) -> float:
        return float(value)
