"""Phase 2 database layer tests."""
from datetime import datetime, timezone

import pytest

from .database import (
    claim_call_for_processing,
    claim_sms_send,
    get_incident,
    get_incidents,
    get_pending_calls,
    init_db,
    insert_incident,
    mark_call_done,
    upsert_call_lifecycle,
    upsert_incident_by_location,
)
from .models import IncidentReport, IncidentType, Location, SeverityLevel


def make_report(call_id: str = "call_001", severity: SeverityLevel = SeverityLevel.high) -> IncidentReport:
    return IncidentReport(
        call_id=call_id,
        timestamp=datetime(2026, 6, 11, 12, 0, 0, tzinfo=timezone.utc),
        location=Location(raw_text="123 Main St", street="Main St"),
        incident_type=IncidentType.fire,
        severity=severity,
        injuries_estimated=2,
        immediate_hazards=["gas leak"],
        caller_phone="+972507401092",
        summary="Building fire with gas leak",
        raw_transcript="Agent: Hello\nUser: Fire at 123 Main",
        language="en",
        extraction_confidence=0.95,
    )


def test_incident_report_rejects_naive_timestamp():
    from pydantic import ValidationError
    with pytest.raises(ValidationError, match="timezone-aware"):
        IncidentReport(
            call_id="x",
            timestamp=datetime(2026, 6, 11, 12, 0, 0),  # naive — no tzinfo
            location=Location(raw_text="Somewhere"),
        )


@pytest.fixture
def db_path(tmp_path):
    return str(tmp_path / "test.db")


@pytest.mark.asyncio
async def test_init_creates_tables(db_path):
    await init_db(db_path)
    import aiosqlite
    async with aiosqlite.connect(db_path) as db:
        cursor = await db.execute("SELECT name FROM sqlite_master WHERE type='table'")
        tables = {row[0] for row in await cursor.fetchall()}
    assert "incidents" in tables
    assert "call_lifecycle" in tables


@pytest.mark.asyncio
async def test_insert_and_retrieve(db_path):
    await init_db(db_path)
    report = make_report()
    call_id = await insert_incident(report, db_path)
    assert call_id == "call_001"

    fetched = await get_incident("call_001", db_path)
    assert fetched is not None
    assert fetched.call_id == "call_001"
    assert fetched.severity == SeverityLevel.high
    assert fetched.location.street == "Main St"
    assert fetched.immediate_hazards == ["gas leak"]
    assert fetched.extraction_confidence == pytest.approx(0.95)


@pytest.mark.asyncio
async def test_get_incidents_list(db_path):
    await init_db(db_path)
    for i in range(3):
        await insert_incident(make_report(f"call_{i:03d}"), db_path)
    results = await get_incidents(limit=10, db_path=db_path)
    assert len(results) == 3


@pytest.mark.asyncio
async def test_upsert_same_call_id_updates(db_path):
    await init_db(db_path)
    report = make_report(call_id="call_abc", severity=SeverityLevel.medium)
    _, is_new = await upsert_incident_by_location(report, db_path)
    assert is_new is True

    updated = make_report(call_id="call_abc", severity=SeverityLevel.critical)
    canonical_id, is_new2 = await upsert_incident_by_location(updated, db_path)
    assert is_new2 is False
    assert canonical_id == "call_abc"


@pytest.mark.asyncio
async def test_upsert_different_call_id_same_location_deduplicates(db_path):
    await init_db(db_path)
    report1 = make_report(call_id="call_first", severity=SeverityLevel.medium)
    canonical1, is_new1 = await upsert_incident_by_location(report1, db_path)
    assert is_new1 is True
    assert canonical1 == "call_first"

    # Second call — same location and incident_type, different call_id, within 15 min.
    report2 = make_report(call_id="call_second", severity=SeverityLevel.critical)
    canonical2, is_new2 = await upsert_incident_by_location(report2, db_path)
    assert is_new2 is False
    assert canonical2 == "call_first"  # existing incident row owns the id

    # Only one incident should exist, with updated severity from call_second.
    all_incidents = await get_incidents(db_path=db_path)
    assert len(all_incidents) == 1
    assert all_incidents[0].severity == SeverityLevel.critical


@pytest.mark.asyncio
async def test_upsert_out_of_window_does_not_dedup(db_path):
    """An incident more than 15 min earlier must NOT deduplicate with a new call."""
    from datetime import timedelta
    await init_db(db_path)
    old_ts = datetime(2026, 6, 11, 10, 0, 0, tzinfo=timezone.utc)
    new_ts = datetime(2026, 6, 11, 12, 0, 0, tzinfo=timezone.utc)  # 2 hours later

    old_report = IncidentReport(
        call_id="call_old",
        timestamp=old_ts,
        location=Location(raw_text="123 Main St", street="Main St"),
        incident_type=IncidentType.fire,
        severity=SeverityLevel.medium,
        injuries_estimated=0,
        immediate_hazards=[],
        caller_phone=None,
        summary="Old fire",
        raw_transcript="",
        language="en",
        extraction_confidence=0.9,
    )
    new_report = IncidentReport(
        call_id="call_new",
        timestamp=new_ts,
        location=Location(raw_text="123 Main St", street="Main St"),
        incident_type=IncidentType.fire,
        severity=SeverityLevel.critical,
        injuries_estimated=3,
        immediate_hazards=["smoke"],
        caller_phone=None,
        summary="New fire",
        raw_transcript="",
        language="en",
        extraction_confidence=0.95,
    )
    _, is_new1 = await upsert_incident_by_location(old_report, db_path)
    assert is_new1 is True

    canonical, is_new2 = await upsert_incident_by_location(new_report, db_path)
    assert is_new2 is True  # should NOT dedup — 2 hours apart
    assert canonical == "call_new"

    all_incidents = await get_incidents(db_path=db_path)
    assert len(all_incidents) == 2


@pytest.mark.asyncio
async def test_claim_call_for_processing(db_path):
    await init_db(db_path)
    await upsert_call_lifecycle("call_x", ended=1, db_path=db_path)

    result = await claim_call_for_processing("call_x", db_path=db_path)
    assert result is True

    result2 = await claim_call_for_processing("call_x", db_path=db_path)
    assert result2 is False


@pytest.mark.asyncio
async def test_mark_call_done(db_path):
    await init_db(db_path)
    await upsert_call_lifecycle("call_y", ended=1, db_path=db_path)
    await claim_call_for_processing("call_y", db_path=db_path)
    await mark_call_done("call_y", db_path=db_path)

    result = await claim_call_for_processing("call_y", db_path=db_path)
    assert result is False


@pytest.mark.asyncio
async def test_claim_sms_send_atomic(db_path):
    await init_db(db_path)
    await upsert_call_lifecycle("call_sms", ended=1, db_path=db_path)

    first = await claim_sms_send("call_sms", db_path=db_path)
    assert first is True

    second = await claim_sms_send("call_sms", db_path=db_path)
    assert second is False


@pytest.mark.asyncio
async def test_get_pending_calls(db_path):
    await init_db(db_path)
    await upsert_call_lifecycle("call_pending", ended=1, db_path=db_path)
    await upsert_call_lifecycle("call_pending", transcript="hello", db_path=db_path)
    await upsert_call_lifecycle("call_done", ended=1, db_path=db_path)
    await upsert_call_lifecycle("call_done", transcript="world", db_path=db_path)
    await claim_call_for_processing("call_done", db_path=db_path)
    await mark_call_done("call_done", db_path=db_path)

    pending = await get_pending_calls(db_path=db_path)
    call_ids = {r["call_id"] for r in pending}
    assert "call_pending" in call_ids
    assert "call_done" not in call_ids
