"""Phase 3 extractor tests — mocks OpenAI to test pipeline logic in isolation."""
from datetime import datetime, timezone
from unittest.mock import AsyncMock, patch

import pytest

from .extractor import _build_report, extract
from .models import IncidentReport, IncidentType, SeverityLevel

_TS = datetime(2026, 6, 11, 12, 0, 0, tzinfo=timezone.utc)

pytestmark = pytest.mark.asyncio

_FIRE_RESPONSE = {
    "location_raw": "15 Herzl Street, Tel Aviv",
    "location_street": "Herzl Street",
    "location_landmark": None,
    "incident_type": "fire",
    "severity": 4,
    "injuries_estimated": 2,
    "immediate_hazards": ["gas leak", "trapped occupants"],
    "summary": "Building fire at 15 Herzl Street with gas leak and 2 trapped persons.",
    "language": "en",
}

_MEDICAL_RESPONSE = {
    "location_raw": "פארק הירקון, ליד גשר הירוק",
    "location_street": None,
    "location_landmark": "גשר הירוק",
    "incident_type": "medical",
    "severity": 3,
    "injuries_estimated": 1,
    "immediate_hazards": [],
    "summary": "Medical emergency at Yarkon Park near the Green Bridge — unconscious person.",
    "language": "he",
}


async def test_extract_fire_english():
    """English fire report with address."""
    with patch("src.extractor._call_openai", new_callable=AsyncMock, return_value=_FIRE_RESPONSE):
        report = await extract("call_fire_001", "irrelevant", "+972501234567", timestamp=_TS)

    assert isinstance(report, IncidentReport)
    assert report.call_id == "call_fire_001"
    assert report.incident_type == IncidentType.fire
    assert report.severity == SeverityLevel.critical
    assert "herzl" in report.location.raw_text.lower()
    assert report.injuries_estimated == 2
    assert any("gas" in h.lower() for h in report.immediate_hazards)
    assert report.extraction_confidence == pytest.approx(0.95)
    assert report.language == "en"
    assert report.caller_phone == "+972501234567"


async def test_extract_medical_hebrew():
    """Hebrew medical emergency."""
    with patch("src.extractor._call_openai", new_callable=AsyncMock, return_value=_MEDICAL_RESPONSE):
        report = await extract("call_med_001", "irrelevant", "+972507654321", timestamp=_TS)

    assert isinstance(report, IncidentReport)
    assert report.incident_type == IncidentType.medical
    assert report.severity == SeverityLevel.high
    assert "ירקון" in report.location.raw_text or "yarkon" in report.location.raw_text.lower()
    assert report.language == "he"
    assert report.extraction_confidence == pytest.approx(0.95)


async def test_extract_empty_transcript_returns_fallback():
    """Empty transcript → short-circuits before OpenAI, returns confidence=0.0 fallback."""
    with patch("src.extractor._call_openai", new_callable=AsyncMock) as mock_api:
        report = await extract("call_empty_001", None, None, timestamp=_TS)
        mock_api.assert_not_called()

    assert isinstance(report, IncidentReport)
    assert report.call_id == "call_empty_001"
    assert report.extraction_confidence == 0.0
    assert report.location.raw_text == "unknown"
    assert "no transcript" in report.summary.lower() or "extraction" in report.summary.lower()


async def test_extract_first_fails_retry_succeeds():
    """First attempt fails, retry with strict prompt succeeds."""
    call_count = 0

    async def mock_call(*args, **kwargs):
        nonlocal call_count
        call_count += 1
        if call_count == 1:
            raise ValueError("bad response on first try")
        return _FIRE_RESPONSE

    with patch("src.extractor._call_openai", side_effect=mock_call):
        report = await extract("call_retry_001", "some transcript", timestamp=_TS)

    assert report.incident_type == IncidentType.fire
    assert report.extraction_confidence == pytest.approx(0.7)  # retry confidence
    assert call_count == 2
