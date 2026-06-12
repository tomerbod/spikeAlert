from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field, field_validator


class IncidentType(str, Enum):
    fire = "fire"
    medical = "medical"
    shooting = "shooting"
    structural = "structural"
    flood = "flood"
    other = "other"


class SeverityLevel(int, Enum):
    low = 1
    medium = 2
    high = 3
    critical = 4


class Location(BaseModel):
    raw_text: str
    street: str | None = None
    landmark: str | None = None


class IncidentReport(BaseModel):
    call_id: str
    timestamp: datetime
    location: Location
    incident_type: IncidentType = IncidentType.other
    severity: SeverityLevel = SeverityLevel.medium
    injuries_estimated: int | None = None
    immediate_hazards: list[str] = Field(default_factory=list)
    caller_phone: str | None = None
    summary: str = ""
    raw_transcript: str = ""
    language: str | None = None
    extraction_confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    latitude: float | None = None
    longitude: float | None = None

    @field_validator("timestamp")
    @classmethod
    def must_be_timezone_aware(cls, v: datetime) -> datetime:
        if v.tzinfo is None or v.utcoffset() is None:
            raise ValueError("timestamp must be timezone-aware (use UTC)")
        return v


class DashboardEvent(BaseModel):
    type: Literal["incident_created", "incident_updated", "activation_changed"]
    data: dict


class ActivationState(BaseModel):
    active: bool = False
    message: str = ""
    activated_at: datetime | None = None
