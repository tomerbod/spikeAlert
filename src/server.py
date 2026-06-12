from __future__ import annotations

import asyncio
import hashlib
import hmac
import json
import logging
import os
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import AsyncGenerator

try:
    from dotenv import load_dotenv
    load_dotenv(override=True)
except ImportError:
    pass

import httpx
from fastapi import FastAPI, Header, HTTPException, Request
from fastapi.responses import HTMLResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles

from .database import (
    claim_call_for_processing,
    claim_sms_send,
    get_call_lifecycle,
    get_incidents,
    get_pending_calls,
    init_db,
    insert_incident,
    mark_call_done,
    upsert_call_lifecycle,
    upsert_incident_by_location,
)
from .dial_client import call_commander_alert, send_confirmation_sms
from .extractor import extract
from .models import ActivationState, DashboardEvent, IncidentReport

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("spikealert")


def _require_dashboard_token(request: Request) -> None:
    """Raise 403 if DASHBOARD_TOKEN is unset or bearer doesn't match."""
    expected = os.environ.get("DASHBOARD_TOKEN")
    token = request.headers.get("Authorization", "").removeprefix("Bearer ")
    if not expected or not hmac.compare_digest(token, expected):
        raise HTTPException(status_code=403, detail="forbidden")


_DEMO_TRANSCRIPTS: dict[str, tuple[str, str]] = {
    "fire": (
        "Caller: שלום, יש אש גדולה ברחוב הרצל 45, קומה שנייה. רואים עשן כבד. "
        "שלושה אנשים תקועים בתוך הבניין, לא יכולים לרדת. "
        "יש ריח גז חזק. מספר הטלפון שלי הוא 050-1234567.",
        "+972501234567",
    ),
    "medical": (
        "Caller: Hello, there is a person unconscious at Azrieli Mall, food court level. "
        "He collapsed, no pulse, we need an ambulance immediately. "
        "My name is David, I am trying CPR. Please hurry.",
        "+972521234567",
    ),
    "shooting": (
        "Caller: יש ירי ברחוב דיזנגוף 80. שמעתי 4-5 יריות. "
        "אנשים בורחים, נראה שיש פצועים על המדרכה. "
        "אני מוסתר בחנות. אנא שלחו כוחות בדחיפות.",
        "+972531234567",
    ),
    "flood": (
        "Caller: The underpass on Ayalon Highway near Shaul HaMelech is completely flooded. "
        "Two cars are stuck inside, water is rising fast. "
        "I can see about four people waving from inside the cars. Please send help.",
        "+972541234567",
    ),
    "structural": (
        "Caller: שלום, פיגום קרס בכיכר רבין. יש הרבה פועלים שנפגעו. "
        "אני רואה לפחות 5-6 אנשים על הרצפה, חלקם לא זזים. "
        "שלחו אמבולנסים ומשטרה. זה קרה לפני 2 דקות.",
        "+972551234567",
    ),
}

# ---------------------------------------------------------------------------
# Background task supervision
# ---------------------------------------------------------------------------

_bg_tasks: set[asyncio.Task] = set()


def _create_task(coro) -> asyncio.Task:
    task = asyncio.create_task(coro)
    _bg_tasks.add(task)

    def _done(t: asyncio.Task) -> None:
        _bg_tasks.discard(t)
        if not t.cancelled() and t.exception():
            logger.error("background task failed: %s", t.exception())

    task.add_done_callback(_done)
    return task


# ---------------------------------------------------------------------------
# SSE broadcaster
# ---------------------------------------------------------------------------

_sse_queues: set[asyncio.Queue] = set()


async def _broadcast(event: DashboardEvent) -> None:
    payload = json.dumps(event.model_dump(mode="json"))
    for q in list(_sse_queues):
        try:
            q.put_nowait(payload)
        except asyncio.QueueFull:
            pass  # slow client — drop rather than block


# ---------------------------------------------------------------------------
# App state
# ---------------------------------------------------------------------------

_activation: ActivationState = ActivationState()


# ---------------------------------------------------------------------------
# Processing pipeline
# ---------------------------------------------------------------------------

async def _process_call(call_id: str, transcript: str | None, caller_phone: str | None) -> None:
    """Extract incident and persist it. Called only after a successful claim."""
    from .geocoder import geocode
    ts = datetime.now(timezone.utc)
    report = await extract(call_id, transcript, caller_phone, timestamp=ts)
    if report.location.raw_text.lower() != "unknown":
        coords = await geocode(report.location.raw_text)
        if coords:
            report = report.model_copy(update={"latitude": coords[0], "longitude": coords[1]})
    incident_id, is_new = await upsert_incident_by_location(report)

    # Use canonical incident_id for broadcast so deduped updates target the right card.
    broadcast_report = report if incident_id == report.call_id else report.model_copy(update={"call_id": incident_id})
    event_type = "incident_created" if is_new else "incident_updated"
    await _broadcast(DashboardEvent(
        type=event_type,
        data=broadcast_report.model_dump(mode="json"),
    ))

    if caller_phone:
        try:
            if await claim_sms_send(call_id):
                await send_confirmation_sms(caller_phone, incident_id)
        except Exception as exc:
            logger.warning("SMS to %s failed: %s", caller_phone, exc)

    if int(report.severity) >= 4 and os.environ.get("COMMANDER_PHONE"):
        try:
            await call_commander_alert(os.environ["COMMANDER_PHONE"], report)
        except Exception as exc:
            logger.warning("commander call failed: %s", exc)

    await mark_call_done(call_id)


async def _try_claim_and_process(call_id: str) -> None:
    """Check ended=1 then atomically claim and process if eligible."""
    row = await get_call_lifecycle(call_id)
    if not row or not row.get("ended"):
        return  # call.ended hasn't arrived yet — don't process prematurely

    if await claim_call_for_processing(call_id):
        _create_task(
            _process_call(call_id, row.get("transcript"), row.get("caller_phone"))
        )


# ---------------------------------------------------------------------------
# Background tasks
# ---------------------------------------------------------------------------

async def _backfill_geocoding() -> None:
    """One-shot on startup: geocode any incident that is missing coordinates."""
    from .geocoder import geocode
    from .database import _connect, DB_PATH
    incidents = await get_incidents(limit=200)
    for inc in incidents:
        if inc.latitude is None and inc.location.raw_text.lower() != "unknown":
            coords = await geocode(inc.location.raw_text)
            if coords:
                async with _connect(DB_PATH) as db:
                    await db.execute(
                        "UPDATE incidents SET latitude=?, longitude=? WHERE call_id=?",
                        (coords[0], coords[1], inc.call_id),
                    )
                    await db.commit()
                logger.info("geocoded %s → %.4f, %.4f", inc.call_id[:16], coords[0], coords[1])
            await asyncio.sleep(1.1)  # Nominatim rate limit: 1 req/sec


async def _startup_sweeper() -> None:
    """Every 10s: heal calls that were missed due to restarts or dropped tasks."""
    while True:
        await asyncio.sleep(10)
        try:
            rows = await get_pending_calls()
            for row in rows:
                _create_task(_try_claim_and_process(row["call_id"]))
        except Exception as exc:
            logger.warning("sweeper error: %s", exc)


# ---------------------------------------------------------------------------
# Lifespan
# ---------------------------------------------------------------------------

async def _auto_seed() -> None:
    """Seed demo incidents if the database is empty (Vercel cold start or fresh local run)."""
    from .demo_data import DEMO_INCIDENTS
    existing = await get_incidents(limit=1)
    if existing:
        return
    logger.info("Empty database — seeding %d demo incidents", len(DEMO_INCIDENTS))
    for report in DEMO_INCIDENTS:
        await insert_incident(report)
    logger.info("Demo seed complete")


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    await _auto_seed()
    sweeper = asyncio.create_task(_startup_sweeper())
    geocoder_task = asyncio.create_task(_backfill_geocoding())
    yield
    sweeper.cancel()
    geocoder_task.cancel()
    for t in list(_bg_tasks):
        t.cancel()


# ---------------------------------------------------------------------------
# App
# ---------------------------------------------------------------------------

app = FastAPI(lifespan=lifespan)

DASHBOARD_DIR = os.path.join(os.path.dirname(__file__), "dashboard")
if os.path.isdir(DASHBOARD_DIR):
    app.mount("/static", StaticFiles(directory=DASHBOARD_DIR), name="static")


# ---------------------------------------------------------------------------
# HMAC verification
# ---------------------------------------------------------------------------

def _verify_request(body: bytes, signature: str | None) -> bool:
    """Return True if request is authentic. Rejects when secret is set but header is absent."""
    secret = os.environ.get("DIAL_WEBHOOK_SECRET", "")
    if not secret:
        return True  # no secret configured — accept all (local-target mode)
    if not signature:
        logger.warning("webhook: secret configured but x-dial-signature header missing")
        return False
    expected = hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


# ---------------------------------------------------------------------------
# Webhook
# ---------------------------------------------------------------------------

@app.post("/webhook/dial")
async def webhook(request: Request, x_dial_signature: str | None = Header(default=None)):
    body = await request.body()

    if not _verify_request(body, x_dial_signature):
        logger.warning("webhook: HMAC mismatch — dropping")
        return JSONResponse({"ok": True})  # always 200

    if os.environ.get("DEV_FIXTURE_LOG") == "true":
        _log_fixture(body)

    try:
        payload = json.loads(body)
    except json.JSONDecodeError:
        logger.warning("webhook: non-JSON body — ignoring")
        return JSONResponse({"ok": True})

    event_type = payload.get("type")
    data = payload.get("data", {})
    call_id = data.get("callId")

    if not call_id:
        return JSONResponse({"ok": True})

    if event_type == "call.ended":
        caller_phone = data.get("from")
        await upsert_call_lifecycle(call_id, ended=1, caller_phone=caller_phone)

        transcript = data.get("transcript")
        if transcript:
            await upsert_call_lifecycle(call_id, transcript=transcript)
            _create_task(_try_claim_and_process(call_id))
        else:
            _create_task(_wait_for_transcript(call_id))

    elif event_type == "call.transcribed":
        # Persist that transcript is expected; gives sweeper a signal to retry if fetch fails.
        await upsert_call_lifecycle(call_id)  # ensure row exists
        _create_task(_fetch_and_process(call_id))

    return JSONResponse({"ok": True})


async def _wait_for_transcript(call_id: str, max_wait: int = 30) -> None:
    """Poll DB every 5s for transcript after call.ended. Sweeper is the safety net."""
    deadline = time.time() + max_wait
    while time.time() < deadline:
        await asyncio.sleep(5)
        row = await get_call_lifecycle(call_id)
        if row and row.get("transcript"):
            await _try_claim_and_process(call_id)
            return
    # After 30s, set retry_deadline so the sweeper picks it up later.
    now = int(time.time())
    from .database import _connect, DB_PATH
    async with _connect(DB_PATH) as db:
        await db.execute(
            "UPDATE call_lifecycle SET retry_deadline = ? WHERE call_id = ?",
            (now + 120, call_id),
        )
        await db.commit()


async def _fetch_and_process(call_id: str) -> None:
    """Fetch transcript from Dial API, store it, then claim and process."""
    api_key = os.environ.get("DIAL_API_KEY", "")
    transcript = None
    try:
        async with httpx.AsyncClient(timeout=10) as client:
            r = await client.get(
                f"https://getdial.ai/api/v1/calls/{call_id}",
                headers={"Authorization": f"Bearer {api_key}"},
            )
            r.raise_for_status()
            call_data = r.json().get("call", {})
            transcript = call_data.get("transcript")
    except Exception as exc:
        logger.warning("failed to fetch transcript for %s: %s — sweeper will retry", call_id, exc)
        # Set retry_deadline so sweeper can process with empty transcript if needed.
        now = int(time.time())
        from .database import _connect, DB_PATH
        async with _connect(DB_PATH) as db:
            await db.execute(
                "UPDATE call_lifecycle SET retry_deadline = ? WHERE call_id = ?",
                (now + 120, call_id),
            )
            await db.commit()
        return

    if transcript:
        await upsert_call_lifecycle(call_id, transcript=transcript)
        await _try_claim_and_process(call_id)
    else:
        # Dial returned 200 but no transcript yet — set a retry deadline.
        # The sweeper will process with empty transcript as a fallback after 2 minutes.
        now = int(time.time())
        from .database import _connect, DB_PATH
        async with _connect(DB_PATH) as db:
            await db.execute(
                "UPDATE call_lifecycle SET retry_deadline = ? WHERE call_id = ?",
                (now + 120, call_id),
            )
            await db.commit()


def _log_fixture(body: bytes) -> None:
    from pathlib import Path
    fixtures = Path(__file__).resolve().parents[1] / "fixtures"
    fixtures.mkdir(exist_ok=True)
    ts = time.time_ns()
    try:
        parsed = json.loads(body)
        event_type = parsed.get("type", "unknown").replace(".", "_")
    except Exception:
        event_type = "unknown"
    (fixtures / f"{event_type}_{ts}.json").write_bytes(body)


# ---------------------------------------------------------------------------
# REST API
# ---------------------------------------------------------------------------

@app.get("/api/incidents")
async def api_incidents():
    incidents = await get_incidents(limit=200)
    return {"incidents": [r.model_dump(mode="json") for r in incidents]}


@app.post("/api/demo/replay")
async def demo_replay(request: Request):
    """Replay a demo scenario through the full pipeline. Body: {"scenario": "fire"|...}"""
    _require_dashboard_token(request)
    body = await request.json()
    scenario = body.get("scenario", "fire")
    transcript, caller_phone = _DEMO_TRANSCRIPTS.get(scenario, _DEMO_TRANSCRIPTS["fire"])
    call_id = f"demo_{scenario}_{uuid.uuid4().hex[:8]}"
    await upsert_call_lifecycle(call_id, ended=1, caller_phone=caller_phone)
    await upsert_call_lifecycle(call_id, transcript=transcript)
    await _try_claim_and_process(call_id)
    return {"ok": True, "call_id": call_id, "scenario": scenario}


@app.post("/api/activation")
async def api_activation(request: Request):
    _require_dashboard_token(request)
    body = await request.json()
    global _activation
    _activation = ActivationState(
        active=bool(body.get("active")),
        message=str(body.get("message", "")),
        activated_at=datetime.now(timezone.utc) if body.get("active") else None,
    )
    await _broadcast(DashboardEvent(
        type="activation_changed",
        data=_activation.model_dump(mode="json"),
    ))
    return {"ok": True}


@app.get("/api/activation")
async def api_activation_state():
    return _activation.model_dump(mode="json")


# ---------------------------------------------------------------------------
# SSE
# ---------------------------------------------------------------------------

@app.get("/events")
async def sse_stream(request: Request):
    queue: asyncio.Queue = asyncio.Queue(maxsize=100)
    _sse_queues.add(queue)

    async def generate() -> AsyncGenerator[str, None]:
        # Send current state on connect — subscribe first so no events are missed.
        incidents = await get_incidents(limit=200)
        # Emit oldest-first so the dashboard's prepend renders newest-at-top.
        for inc in reversed(incidents):
            yield f"data: {json.dumps({'type': 'incident_created', 'data': inc.model_dump(mode='json')})}\n\n"
        yield f"data: {json.dumps({'type': 'activation_changed', 'data': _activation.model_dump(mode='json')})}\n\n"

        try:
            while True:
                if await request.is_disconnected():
                    break
                try:
                    msg = await asyncio.wait_for(queue.get(), timeout=15)
                    yield f"data: {msg}\n\n"
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            _sse_queues.discard(queue)

    return StreamingResponse(generate(), media_type="text/event-stream")


# ---------------------------------------------------------------------------
# Dashboard + health
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {"status": "ok"}


@app.get("/")
async def dashboard():
    html_path = os.path.join(DASHBOARD_DIR, "index.html")
    if os.path.exists(html_path):
        with open(html_path) as f:
            return HTMLResponse(f.read())
    return HTMLResponse("<h1>SpikeAlert</h1><p>Dashboard not yet built.</p>")
