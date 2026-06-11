#!/usr/bin/env python3
"""Seed the database with 5 realistic demo incidents for pre-demo setup."""
import asyncio
import os
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv

load_dotenv()
os.environ.setdefault("SPIKEALERT_DB", "spikealert.db")

from src.database import init_db, insert_incident
from src.models import IncidentReport, IncidentType, Location, SeverityLevel

_NOW = datetime.now(timezone.utc)


DEMO_INCIDENTS = [
    IncidentReport(
        call_id="demo_001",
        timestamp=_NOW - timedelta(minutes=3),
        location=Location(raw_text="רחוב הרצל 45, תל אביב", street="הרצל 45", landmark="ליד הבנק"),
        incident_type=IncidentType.fire,
        severity=SeverityLevel.critical,
        injuries_estimated=3,
        immediate_hazards=["gas leak", "trapped occupants", "electrical hazard"],
        caller_phone="+972501111111",
        summary="Building fire on 5th floor, 3 injured, gas leak detected, 2 residents trapped.",
        raw_transcript="Agent: שלום, SpikeAlert.\nUser: שלום, יש שריפה ברחוב הרצל 45, קומה חמש! יש גז! שני אנשים כלואים!",
        language="he",
        extraction_confidence=0.95,
    ),
    IncidentReport(
        call_id="demo_002",
        timestamp=_NOW - timedelta(minutes=8),
        location=Location(raw_text="פארק הירקון, ליד גשר הירוק, תל אביב", landmark="גשר הירוק"),
        incident_type=IncidentType.medical,
        severity=SeverityLevel.high,
        injuries_estimated=1,
        immediate_hazards=[],
        caller_phone="+972502222222",
        summary="Unconscious man found at Yarkon Park near Green Bridge, not breathing.",
        raw_transcript="Agent: Hello, SpikeAlert.\nUser: There's a man collapsed near the Green Bridge in Yarkon Park, he's unconscious and not breathing!",
        language="en",
        extraction_confidence=0.95,
    ),
    IncidentReport(
        call_id="demo_003",
        timestamp=_NOW - timedelta(minutes=15),
        location=Location(raw_text="כיכר רבין, תל אביב", street="כיכר רבין", landmark="הפסל"),
        incident_type=IncidentType.structural,
        severity=SeverityLevel.high,
        injuries_estimated=None,
        immediate_hazards=["falling debris", "crowd present"],
        caller_phone="+972503333333",
        summary="Scaffolding collapse at Rabin Square, falling debris, large crowd present.",
        raw_transcript="Agent: שלום.\nUser: פיגום קרס בכיכר רבין, יש שברים נופלים ואנשים מסביב!",
        language="he",
        extraction_confidence=0.92,
    ),
    IncidentReport(
        call_id="demo_004",
        timestamp=_NOW - timedelta(minutes=22),
        location=Location(raw_text="שדרות בן גוריון 12, תל אביב", street="בן גוריון 12"),
        incident_type=IncidentType.flood,
        severity=SeverityLevel.medium,
        injuries_estimated=None,
        immediate_hazards=["flooded basement", "electrical risk"],
        caller_phone="+972504444444",
        summary="Severe flooding in basement apartment on Ben Gurion 12, electrical boxes submerged.",
        raw_transcript="Agent: Hello.\nUser: My basement is flooded on Ben Gurion 12! The electrical boxes are underwater!",
        language="en",
        extraction_confidence=0.9,
    ),
    IncidentReport(
        call_id="demo_005",
        timestamp=_NOW - timedelta(minutes=35),
        location=Location(raw_text="תחנת הרכבת תל אביב מרכז", landmark="תחנת רכבת"),
        incident_type=IncidentType.medical,
        severity=SeverityLevel.medium,
        injuries_estimated=1,
        immediate_hazards=[],
        caller_phone="+972505555555",
        summary="Elderly woman fell on the stairs at Tel Aviv Central train station, possible fracture.",
        raw_transcript="Agent: שלום.\nUser: אישה קשישה נפלה על המדרגות בתחנת הרכבת תל אביב מרכז, היא נראית פגועה ברגל.",
        language="he",
        extraction_confidence=0.88,
    ),
]


async def main():
    await init_db()
    print(f"Seeding {len(DEMO_INCIDENTS)} demo incidents...")
    for report in DEMO_INCIDENTS:
        await insert_incident(report)
        severity_name = report.severity.name.upper()
        print(f"  ✓ [{severity_name}] {report.location.raw_text[:45]}")
    print("Done. Start the server and open http://localhost:8000")


if __name__ == "__main__":
    asyncio.run(main())
