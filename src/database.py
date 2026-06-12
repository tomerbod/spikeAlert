from __future__ import annotations

import json
import os
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

import aiosqlite

from .models import IncidentReport, IncidentType, Location, SeverityLevel

_DEFAULT_DB = "/tmp/spikealert.db" if os.path.isdir("/tmp") else "spikealert.db"
DB_PATH = os.environ.get("SPIKEALERT_DB", _DEFAULT_DB)

_CREATE_INCIDENTS = """
CREATE TABLE IF NOT EXISTS incidents (
    call_id TEXT PRIMARY KEY,
    timestamp TEXT NOT NULL,
    location_raw TEXT NOT NULL,
    location_street TEXT,
    location_landmark TEXT,
    incident_type TEXT NOT NULL DEFAULT 'other',
    severity INTEGER NOT NULL DEFAULT 2,
    injuries_estimated INTEGER,
    immediate_hazards TEXT NOT NULL DEFAULT '[]',
    caller_phone TEXT,
    summary TEXT NOT NULL DEFAULT '',
    raw_transcript TEXT NOT NULL DEFAULT '',
    language TEXT,
    extraction_confidence REAL NOT NULL DEFAULT 1.0,
    latitude REAL,
    longitude REAL
)
"""

_CREATE_CALL_LIFECYCLE = """
CREATE TABLE IF NOT EXISTS call_lifecycle (
    call_id TEXT PRIMARY KEY,
    ended INTEGER NOT NULL DEFAULT 0,
    transcript TEXT,
    caller_phone TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    lease_until INTEGER,
    sms_sent INTEGER NOT NULL DEFAULT 0,
    retry_deadline INTEGER
)
"""


@asynccontextmanager
async def _connect(db_path: str = DB_PATH):
    async with aiosqlite.connect(db_path, timeout=10) as db:
        db.row_factory = aiosqlite.Row
        await db.execute("PRAGMA journal_mode=WAL")
        yield db


async def init_db(db_path: str = DB_PATH) -> None:
    async with _connect(db_path) as db:
        await db.execute(_CREATE_INCIDENTS)
        await db.execute(_CREATE_CALL_LIFECYCLE)
        # Migrate existing DBs that predate the lat/lng columns.
        for col, coltype in [("latitude", "REAL"), ("longitude", "REAL")]:
            try:
                await db.execute(f"ALTER TABLE incidents ADD COLUMN {col} {coltype}")
            except Exception:
                pass  # column already exists
        await db.commit()


def _row_to_incident(row: aiosqlite.Row) -> IncidentReport:
    return IncidentReport(
        call_id=row["call_id"],
        timestamp=datetime.fromisoformat(row["timestamp"]),
        location=Location(
            raw_text=row["location_raw"],
            street=row["location_street"],
            landmark=row["location_landmark"],
        ),
        incident_type=IncidentType(row["incident_type"]),
        severity=SeverityLevel(row["severity"]),
        injuries_estimated=row["injuries_estimated"],
        immediate_hazards=json.loads(row["immediate_hazards"]),
        caller_phone=row["caller_phone"],
        summary=row["summary"] or "",
        raw_transcript=row["raw_transcript"] or "",
        language=row["language"],
        extraction_confidence=row["extraction_confidence"],
        latitude=row["latitude"],
        longitude=row["longitude"],
    )


def _incident_params(report: IncidentReport) -> dict:
    return {
        "call_id": report.call_id,
        "timestamp": report.timestamp.astimezone(timezone.utc).isoformat(),
        "location_raw": report.location.raw_text,
        "location_street": report.location.street,
        "location_landmark": report.location.landmark,
        "incident_type": report.incident_type.value,
        "severity": int(report.severity),
        "injuries_estimated": report.injuries_estimated,
        "immediate_hazards": json.dumps(report.immediate_hazards),
        "caller_phone": report.caller_phone,
        "summary": report.summary,
        "raw_transcript": report.raw_transcript,
        "language": report.language,
        "extraction_confidence": report.extraction_confidence,
        "latitude": report.latitude,
        "longitude": report.longitude,
    }


async def insert_incident(report: IncidentReport, db_path: str = DB_PATH) -> str:
    params = _incident_params(report)
    async with _connect(db_path) as db:
        await db.execute(
            """INSERT OR REPLACE INTO incidents
               (call_id, timestamp, location_raw, location_street, location_landmark,
                incident_type, severity, injuries_estimated, immediate_hazards,
                caller_phone, summary, raw_transcript, language, extraction_confidence,
                latitude, longitude)
               VALUES (:call_id, :timestamp, :location_raw, :location_street, :location_landmark,
                       :incident_type, :severity, :injuries_estimated, :immediate_hazards,
                       :caller_phone, :summary, :raw_transcript, :language, :extraction_confidence,
                       :latitude, :longitude)""",
            params,
        )
        await db.commit()
    return report.call_id


_DEDUP_WINDOW_SECONDS = 15 * 60


def _normalize_location(raw: str) -> str:
    return raw.lower().strip()


async def upsert_incident_by_location(
    report: IncidentReport, db_path: str = DB_PATH
) -> tuple[str, bool]:
    """Dedup by location + incident_type within 15 min window.

    If a matching incident exists, updates it in place and returns its call_id.
    Otherwise inserts a new row. Returns (canonical_call_id, is_new).
    Runs only after a successful claim, so concurrent races are not a concern.
    """
    params = _incident_params(report)
    norm_loc = _normalize_location(report.location.raw_text)
    report_ts_utc = report.timestamp.astimezone(timezone.utc)
    report_ts_iso = report_ts_utc.isoformat()
    cutoff_ts = report_ts_utc.timestamp() - _DEDUP_WINDOW_SECONDS
    cutoff_iso = datetime.fromtimestamp(cutoff_ts, tz=timezone.utc).isoformat()

    async with _connect(db_path) as db:
        # Check for same-location same-type incident within the dedup window.
        # Both bounds ensure we only merge with incidents from the same ~15-min window.
        existing = await db.execute(
            """SELECT call_id FROM incidents
               WHERE lower(trim(location_raw)) = ?
                 AND incident_type = ?
                 AND timestamp >= ?
                 AND timestamp <= ?
               ORDER BY timestamp DESC
               LIMIT 1""",
            (norm_loc, report.incident_type.value, cutoff_iso, report_ts_iso),
        )
        row = await existing.fetchone()

        if row is not None:
            # Update the existing incident with the latest extracted data.
            existing_call_id = row["call_id"]
            await db.execute(
                """UPDATE incidents SET
                     severity = :severity,
                     injuries_estimated = :injuries_estimated,
                     immediate_hazards = :immediate_hazards,
                     summary = :summary,
                     raw_transcript = :raw_transcript,
                     language = :language,
                     extraction_confidence = :extraction_confidence,
                     latitude = COALESCE(:latitude, latitude),
                     longitude = COALESCE(:longitude, longitude)
                   WHERE call_id = :existing_call_id""",
                {**params, "existing_call_id": existing_call_id},
            )
            await db.commit()
            return existing_call_id, False

        # No matching incident — insert a new row.
        await db.execute(
            """INSERT OR REPLACE INTO incidents
               (call_id, timestamp, location_raw, location_street, location_landmark,
                incident_type, severity, injuries_estimated, immediate_hazards,
                caller_phone, summary, raw_transcript, language, extraction_confidence,
                latitude, longitude)
               VALUES (:call_id, :timestamp, :location_raw, :location_street, :location_landmark,
                       :incident_type, :severity, :injuries_estimated, :immediate_hazards,
                       :caller_phone, :summary, :raw_transcript, :language, :extraction_confidence,
                       :latitude, :longitude)""",
            params,
        )
        await db.commit()
    return report.call_id, True


async def get_incidents(limit: int = 50, db_path: str = DB_PATH) -> list[IncidentReport]:
    async with _connect(db_path) as db:
        cursor = await db.execute(
            "SELECT * FROM incidents ORDER BY timestamp DESC LIMIT ?", (limit,)
        )
        rows = await cursor.fetchall()
    return [_row_to_incident(r) for r in rows]


async def get_incident(call_id: str, db_path: str = DB_PATH) -> IncidentReport | None:
    async with _connect(db_path) as db:
        cursor = await db.execute(
            "SELECT * FROM incidents WHERE call_id = ?", (call_id,)
        )
        row = await cursor.fetchone()
    return _row_to_incident(row) if row else None


async def upsert_call_lifecycle(
    call_id: str,
    *,
    ended: int | None = None,
    transcript: str | None = None,
    caller_phone: str | None = None,
    db_path: str = DB_PATH,
) -> None:
    """Create or update a call_lifecycle row; non-None fields overwrite existing values."""
    async with _connect(db_path) as db:
        await db.execute(
            "INSERT OR IGNORE INTO call_lifecycle (call_id) VALUES (?)", (call_id,)
        )
        if ended is not None:
            await db.execute(
                "UPDATE call_lifecycle SET ended = ? WHERE call_id = ?", (ended, call_id)
            )
        if transcript is not None:
            await db.execute(
                "UPDATE call_lifecycle SET transcript = ? WHERE call_id = ?",
                (transcript, call_id),
            )
        if caller_phone is not None:
            await db.execute(
                "UPDATE call_lifecycle SET caller_phone = ? WHERE call_id = ?",
                (caller_phone, call_id),
            )
        await db.commit()


async def get_call_lifecycle(call_id: str, db_path: str = DB_PATH) -> dict | None:
    async with _connect(db_path) as db:
        cursor = await db.execute(
            "SELECT * FROM call_lifecycle WHERE call_id = ?", (call_id,)
        )
        row = await cursor.fetchone()
    return dict(row) if row else None


async def claim_call_for_processing(
    call_id: str, lease_seconds: int = 60, db_path: str = DB_PATH
) -> bool:
    """Atomic lease acquisition. Returns True if this caller now owns processing."""
    now = int(time.time())
    lease_until = now + lease_seconds
    async with _connect(db_path) as db:
        cursor = await db.execute(
            """UPDATE call_lifecycle
               SET status = 'processing', lease_until = ?
               WHERE call_id = ?
                 AND (status = 'pending'
                      OR (status = 'processing' AND lease_until < ?))""",
            (lease_until, call_id, now),
        )
        await db.commit()
        return cursor.rowcount == 1


async def mark_call_done(call_id: str, db_path: str = DB_PATH) -> None:
    async with _connect(db_path) as db:
        await db.execute(
            "UPDATE call_lifecycle SET status = 'done' WHERE call_id = ?", (call_id,)
        )
        await db.commit()


async def claim_sms_send(call_id: str, db_path: str = DB_PATH) -> bool:
    """Atomically flip sms_sent 0→1. Returns True only for the first caller."""
    async with _connect(db_path) as db:
        cursor = await db.execute(
            "UPDATE call_lifecycle SET sms_sent = 1 WHERE call_id = ? AND sms_sent = 0",
            (call_id,),
        )
        await db.commit()
        return cursor.rowcount == 1


async def get_pending_calls(db_path: str = DB_PATH) -> list[dict]:
    """Return calls that are ended and not done — for the startup sweeper."""
    now = int(time.time())
    async with _connect(db_path) as db:
        cursor = await db.execute(
            """SELECT * FROM call_lifecycle
               WHERE ended = 1 AND status != 'done'
                 AND (transcript IS NOT NULL
                      OR (retry_deadline IS NOT NULL AND retry_deadline <= ?))""",
            (now,),
        )
        rows = await cursor.fetchall()
    return [dict(r) for r in rows]
