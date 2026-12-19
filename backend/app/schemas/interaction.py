from datetime import datetime
from typing import Literal

from pydantic import (
    AliasChoices, AwareDatetime, BaseModel, ConfigDict, Field, computed_field, field_validator,
)

from .deal import utc_timestamp


MemorySyncStatus = Literal["not_configured", "pending", "synced", "failed"]


class InteractionFields(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    interaction_type: str = Field(
        default="note", min_length=1, max_length=80,
        validation_alias=AliasChoices("interaction_type", "type"),
    )
    title: str = Field(default="", max_length=200)
    content: str = Field(min_length=1, max_length=10_000)


class InteractionCreate(InteractionFields):
    date: AwareDatetime | None = None


class InteractionUpdate(BaseModel):
    """Partial edit of an interaction. Every field is optional."""

    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")

    interaction_type: str | None = Field(
        default=None, min_length=1, max_length=80,
        validation_alias=AliasChoices("interaction_type", "type"),
    )
    title: str | None = Field(default=None, max_length=200)
    content: str | None = Field(default=None, min_length=1, max_length=10_000)
    date: AwareDatetime | None = None


class Interaction(InteractionFields):
    id: int
    deal_id: int
    timestamp: datetime
    memory_sync_status: MemorySyncStatus

    _normalize_timestamp = field_validator("timestamp")(utc_timestamp)

    @computed_field
    @property
    def memory_status(self) -> Literal["pending", "synced", "failed"]:
        if self.memory_sync_status == "not_configured":
            return "synced"
        return self.memory_sync_status
