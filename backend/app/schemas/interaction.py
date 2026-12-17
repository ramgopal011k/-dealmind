from datetime import datetime
from typing import Literal

from pydantic import AliasChoices, AwareDatetime, BaseModel, ConfigDict, Field, field_validator

from .deal import utc_timestamp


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


class Interaction(InteractionFields):
    id: int
    deal_id: int
    timestamp: datetime
    memory_sync_status: Literal["not_configured"]
    # The frontend treats original records saved as contextual memory as synced.
    memory_status: Literal["synced"] = "synced"

    _normalize_timestamp = field_validator("timestamp")(utc_timestamp)
