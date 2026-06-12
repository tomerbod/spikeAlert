from __future__ import annotations

import json
import logging
import os
from datetime import datetime, timezone

logger = logging.getLogger("spikealert.extractor")

from openai import AsyncOpenAI

from .models import IncidentReport, IncidentType, Location, SeverityLevel

_client: AsyncOpenAI | None = None

_SYSTEM_PROMPT = """\
You are an emergency triage analyst. You are designed to output JSON.
Extract structured incident data from this call transcript between an AI voice agent \
and a caller reporting an emergency. If information is not stated, use null or reasonable defaults.
Be conservative with severity — only mark critical if there is immediate life threat.
Return only one valid JSON object matching the provided schema, no explanation."""

# Schema compatible with OpenAI structured outputs strict mode.
# All properties must be required; optional values use null type.
_SCHEMA = {
    "type": "object",
    "properties": {
        "location_raw": {
            "type": "string",
            "description": "Full location exactly as stated by caller"
        },
        "location_street": {
            "type": ["string", "null"],
            "description": "Street address if identifiable, else null"
        },
        "location_landmark": {
            "type": ["string", "null"],
            "description": "Landmark or building name if mentioned, else null"
        },
        "incident_type": {
            "type": "string",
            "enum": ["fire", "medical", "shooting", "structural", "flood", "other"]
        },
        "severity": {
            "type": "integer",
            "enum": [1, 2, 3, 4],
            "description": "1=low, 2=medium, 3=high, 4=critical"
        },
        "injuries_estimated": {
            "type": ["integer", "null"],
            "description": "Number of injured persons if mentioned, else null"
        },
        "immediate_hazards": {
            "type": "array",
            "items": {"type": "string"},
            "description": "List of immediate hazards (gas leak, fire, weapon, etc.)"
        },
        "summary": {
            "type": "string",
            "description": "One-sentence human-readable summary of the incident"
        },
        "language": {
            "type": ["string", "null"],
            "description": "Detected language code, e.g. 'en' or 'he', else null"
        },
    },
    "required": [
        "location_raw", "location_street", "location_landmark",
        "incident_type", "severity", "injuries_estimated",
        "immediate_hazards", "summary", "language"
    ],
    "additionalProperties": False,
}


def _get_client() -> AsyncOpenAI:
    global _client
    if _client is None:
        _client = AsyncOpenAI(api_key=os.environ["OPENAI_API_KEY"])
    return _client


def _safe_incident_type(value: str | None) -> IncidentType:
    try:
        return IncidentType(value or "other")
    except ValueError:
        return IncidentType.other


def _safe_severity(value: int | None) -> SeverityLevel:
    try:
        return SeverityLevel(int(value or 2))
    except (ValueError, TypeError):
        return SeverityLevel.medium


async def _call_openai(transcript: str, caller_phone: str | None, strict: bool = False) -> dict:
    model = os.environ.get("OPENAI_MODEL", "gpt-4o")
    user_content = f"Transcript:\n{transcript or '[no transcript available]'}"
    if caller_phone:
        user_content += f"\n\nCaller phone: {caller_phone}"

    response = await _get_client().chat.completions.create(
        model=model,
        response_format={
            "type": "json_schema",
            "json_schema": {
                "name": "incident_report",
                "strict": True,
                "schema": _SCHEMA,
            },
        },
        messages=[
            {"role": "system", "content": _SYSTEM_PROMPT},
            {"role": "user", "content": user_content},
        ],
        temperature=0 if strict else 0.1,
    )
    return json.loads(response.choices[0].message.content)


async def extract(
    call_id: str,
    transcript: str | None,
    caller_phone: str | None = None,
    timestamp: datetime | None = None,
) -> IncidentReport:
    """Extract structured IncidentReport from a call transcript.

    On extraction failure, returns a partial report with extraction_confidence=0.0
    rather than raising so the webhook pipeline can still persist something.
    """
    if timestamp is None:
        timestamp = datetime.now(timezone.utc)

    # Skip OpenAI entirely for blank transcripts — there's nothing to extract.
    if not transcript or not transcript.strip():
        return IncidentReport(
            call_id=call_id,
            timestamp=timestamp,
            location=Location(raw_text="unknown"),
            incident_type=IncidentType.other,
            severity=SeverityLevel.medium,
            caller_phone=caller_phone,
            raw_transcript="",
            summary="[no transcript available — manual review required]",
            extraction_confidence=0.0,
        )

    try:
        data = await _call_openai(transcript, caller_phone, strict=False)
        return _build_report(call_id, data, transcript, caller_phone, timestamp, confidence=0.95)
    except Exception as e:
        logger.warning("extraction attempt 1 failed for %s: %s", call_id, e)

    # Retry once with strict temperature-0 prompt.
    try:
        data = await _call_openai(transcript or "", caller_phone, strict=True)
        return _build_report(call_id, data, transcript, caller_phone, timestamp, confidence=0.7)
    except Exception as e:
        logger.warning("extraction attempt 2 failed for %s: %s", call_id, e)

    # Graceful fallback — partial incident.
    return IncidentReport(
        call_id=call_id,
        timestamp=timestamp,
        location=Location(raw_text="unknown"),
        incident_type=IncidentType.other,
        severity=SeverityLevel.medium,
        caller_phone=caller_phone,
        raw_transcript=transcript or "",
        summary="[extraction failed — manual review required]",
        extraction_confidence=0.0,
    )


def _build_report(
    call_id: str,
    data: dict,
    transcript: str | None,
    caller_phone: str | None,
    timestamp: datetime,
    confidence: float,
) -> IncidentReport:
    return IncidentReport(
        call_id=call_id,
        timestamp=timestamp,
        location=Location(
            raw_text=data.get("location_raw") or "unknown",
            street=data.get("location_street"),
            landmark=data.get("location_landmark"),
        ),
        incident_type=_safe_incident_type(data.get("incident_type")),
        severity=_safe_severity(data.get("severity")),
        injuries_estimated=data.get("injuries_estimated"),
        immediate_hazards=data.get("immediate_hazards") or [],
        caller_phone=caller_phone,
        summary=data.get("summary", ""),
        raw_transcript=transcript or "",
        language=data.get("language"),
        extraction_confidence=confidence,
    )
