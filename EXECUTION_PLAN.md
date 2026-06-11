# SpikeAlert — Execution Plan

Hackathon window: June 11 18:00 → June 12 10:00 (16 hours)

---

## Phase 0 — Environment Setup + Dial Spike (18:00–19:30, 90 min)

**Goal**: runnable skeleton with all dependencies installed, Dial account live, AND raw webhook payloads captured from a real call before any business logic is written.

Tasks:
- [ ] `pip install fastapi uvicorn anthropic aiosqlite httpx python-dotenv`  
- [ ] `npm install -g @getdial/cli` + `dial onboard`  
- [ ] Get API keys: Dial (`sk_live_*`) + Anthropic  
- [ ] Create `.env` with `DIAL_API_KEY`, `ANTHROPIC_API_KEY`, `DIAL_WEBHOOK_SECRET=` (blank until signing verified), `ANTHROPIC_MODEL=claude-sonnet-4-6`, `COMMANDER_PHONE=<your-number>`  
- [ ] Verify `dial doctor` passes  
- [ ] Start ngrok immediately: `ngrok http 8000` — get public URL, keep it alive all night  
- [ ] Write a 10-line raw-logging server: dump every incoming request **headers + raw body bytes** (including `X-Dial-Signature`, `X-Dial-Timestamp` or equivalent signing fields) to `fixtures/` directory — headers are required for HMAC verification
- [ ] Add `fixtures/` to `.gitignore` immediately (raw payloads contain caller phone numbers and transcripts)  
- [ ] Configure Dial number with triage `inboundInstruction` and set webhook to `https://<ngrok>/webhook/dial`  
- [ ] Make a real test call — verify `call.ended` arrives, note timing, capture transcript payload  
- [ ] Verify Anthropic API: `python -c "import anthropic; c=anthropic.Anthropic(); print(c.models.list())"` — confirm `ANTHROPIC_MODEL` is valid  
- [ ] Verify Dial outbound SMS: `dial message --to <your-phone> --body "SpikeAlert test"` — confirm delivery  
- [ ] Freeze: write `fixtures/sample_call_ended.json` and `fixtures/sample_call_transcribed.json` from real payloads  

Deliverable: `fixtures/` contains real Dial payloads; Anthropic API confirmed; `curl localhost:8000/health` → `{"status":"ok"}`

**Why this phase matters**: all downstream implementation is built against actual payload shapes. A wrong assumption here causes a demo-day hard failure.

---

## Phase 1 — Data Models (19:30–20:00, 30 min)

**Goal**: typed contracts that every other layer depends on.

File: `src/models.py`

```python
class IncidentType(str, Enum):
    fire / medical / shooting / structural / flood / other

class SeverityLevel(int, Enum):
    low=1 / medium=2 / high=3 / critical=4

class Location(BaseModel):
    raw_text: str
    street: str | None
    landmark: str | None

class IncidentReport(BaseModel):
    call_id: str
    timestamp: datetime
    location: Location
    incident_type: IncidentType
    severity: SeverityLevel
    injuries_estimated: int | None
    immediate_hazards: list[str]
    caller_phone: str | None
    summary: str           # 1-sentence human-readable
    raw_transcript: str
    language: str | None   # detected language code e.g. "en", "he"
    extraction_confidence: float  # 0.0–1.0

class DashboardEvent(BaseModel):
    type: Literal["incident_created", "incident_updated", "activation_changed"]
    data: dict
```

Deliverable: `python -c "from src.models import IncidentReport"` succeeds.

---

## Phase 2 — Database Layer (20:00–20:30, 30 min)

**Goal**: persist incidents, survive server restarts during demo.

File: `src/database.py`

- `init_db()` — create tables on startup
- `insert_incident(report: IncidentReport) → str`
- `get_incidents(limit=50) → list[IncidentReport]`
- `get_incident(call_id) → IncidentReport | None`
- `upsert_incident_by_location(report: IncidentReport) → (str, bool)` — returns `(id, is_new)`. Dedup heuristic: if an existing incident shares the same normalized location AND incident_type AND was created within 15 minutes, update it instead of inserting a new record.
- SQLite via `aiosqlite`
- Two tables:
  - `incidents` — the extracted IncidentReport records, JSON columns for nested fields
  - `call_lifecycle` — `(call_id TEXT PRIMARY KEY, ended INT, transcript TEXT, status TEXT DEFAULT 'pending', lease_until INT, sms_sent INT DEFAULT 0, retry_deadline INT)` — `status` is `'pending' | 'processing' | 'done'`; survives restarts
- `claim_call_for_processing(call_id) → bool` — atomic lease acquisition:
  `UPDATE call_lifecycle SET status='processing', lease_until=<now+60s> WHERE call_id=? AND (status='pending' OR (status='processing' AND lease_until < <now>))`
  Returns True if 1 row updated
- `mark_call_done(call_id)` — called AFTER incident persisted + SMS attempted:
  `UPDATE call_lifecycle SET status='done' WHERE call_id=?`
- Startup sweeper task (runs every 10s): `SELECT * FROM call_lifecycle WHERE ended=1 AND status!='done' AND (transcript IS NOT NULL OR retry_deadline <= <now>)` → attempt to claim and process each row; heals missed calls after restarts

Deliverable: `pytest src/test_database.py` — insert + retrieve round-trip passes; dedup test confirms same-location same-type within 15min updates rather than inserts.

---

## Phase 3 — Claude Extraction Pipeline (20:30–22:00, 90 min)

**Goal**: transcript → validated `IncidentReport` in under 3 seconds.

File: `src/extractor.py`

Strategy:
1. Use model from `ANTHROPIC_MODEL` env var (validated in Phase 0), with tool use / JSON schema for structured output
2. Prompt instructs Claude to extract all fields from raw transcript
3. Fallback defaults for missing fields (e.g., `severity=medium` if unclear)
4. Validate output with Pydantic before returning
5. On Pydantic validation error: retry once with a stricter prompt; on second failure: return a partial incident with `extraction_confidence=0.0` rather than raising

Prompt skeleton:
```
You are an emergency triage analyst. Extract structured incident data from this 
call transcript. If information is not stated, use null or reasonable defaults.
Be conservative with severity — only mark critical if there is immediate life threat.
Detect the language spoken and include it as a BCP-47 code (e.g. "en", "he", "ar").

Transcript:
<transcript>

Return JSON matching the IncidentReport schema.
```

Test suite (`src/test_extractor.py`) uses saved fixtures from Phase 0:
- Real call payload with known address and injuries
- Empty transcript (caller hung up immediately)
- Malformed/garbled transcript
- Non-English transcript

Deliverable: `pytest src/test_extractor.py` passes all 4 cases; returns valid `IncidentReport` or graceful partial on failures.

---

## Phase 4 — Dial Configuration (22:00–22:30, 30 min)

**Goal**: Dial number fully configured (already started in Phase 0 spike; this phase firms up the final production prompt and verifies the full payload format).

File: `dial_setup.sh`

Steps:
1. `dial number list` — find provisioned number ID
2. Set `inboundInstruction` on the number (update from Phase 0 draft to final prompt):

```
You are SpikeAlert, an emergency triage AI assistant. A major crisis event has been 
declared. Remain calm, professional, and empathetic. Your job is to collect critical 
information from callers who are witnessing or experiencing an emergency.

Ask the following in order, but adapt naturally to the conversation:
1. "Are you safe right now?" — if no, instruct them to move away and call 911 if possible
2. "What is the exact location of the incident?" — street address, landmark, intersection
3. "What is happening?" — type of emergency
4. "How many people appear to be hurt or in danger?"
5. "Are there any immediate hazards like fire, gas leaks, or armed persons?"
6. "What is the best number to reach you on?"

End with: "Thank you. Your report has been received and is being reviewed by the dispatch team. 
If you are in immediate danger, please call 911. Stay safe."

Keep responses brief. Do not give medical or safety advice beyond basic instructions. 
If the caller is incoherent or the situation is immediately life-threatening, tell them 
to call 911 directly and end the call.
```

3. Set webhook URL to `https://<ngrok-or-fly>/webhook/dial`
4. Test with a real phone call

Deliverable: Call the Dial number, complete a triage interview, see `call.ended` logged in server console.

---

## Phase 5 — Webhook Server (22:30–00:30, 120 min)

**Goal**: receive Dial events, trigger extraction, broadcast to dashboard.

File: `src/server.py`

Endpoints:
```
POST /webhook/dial          — receive call.ended / call.transcribed events
GET  /api/incidents         — list all incidents (JSON)
GET  /api/incidents/{id}    — single incident
GET  /api/activation        — current activation state
POST /api/activation        — toggle crisis mode (sets activation message)
GET  /events                — SSE stream for dashboard real-time updates
GET  /health                — liveness check
GET  /                      — serve dashboard HTML
```

Webhook handler — call lifecycle state machine (persisted to `call_lifecycle` DB table):
```
on call.ended (or combined payload containing transcript):
  1. Log raw headers + body to fixtures/ (DEV_FIXTURE_LOG=true guard; fixtures/ is gitignored)
  2. Upsert call_lifecycle row: set ended=1; if transcript in payload, set transcript field
  3. If transcript is set: call claim_call_for_processing(call_id) → proceed if True
  4. If transcript still None: spawn background task — every 5s recheck DB row;
     if transcript set, claim and process; if 30s elapsed, claim and process with empty transcript

on call.transcribed (separate event):
  1. Log raw payload (dev flag)
  2. Update call_lifecycle: set transcript field
  3. If ended=1 in DB: call claim_call_for_processing(call_id) → proceed if True
  4. If ended=0: nothing — call.ended handler will pick it up when it arrives

claim_call_for_processing (atomic lease, survives restarts):
  → SQL: UPDATE call_lifecycle SET status='processing', lease_until=<now+60s>
         WHERE call_id=? AND (status='pending' OR (status='processing' AND lease_until < <now>))
  → Returns True if 1 row updated; False if already owned or done

extraction (exactly-once — only reached after successful claim):
  1. Run extractor.extract(transcript, caller_phone) — transcript may be empty
  2. upsert_incident_by_location(report) → (id, is_new)
  3. Broadcast SSE event {type: "incident_created" | "incident_updated", data: report}
  4. Send outbound SMS to caller_phone if not None
     → On success: UPDATE call_lifecycle SET sms_sent=1 WHERE call_id=?
     → On failure: log only; do not retry SMS in demo context
  5. If severity == critical AND COMMANDER_PHONE env is set → outbound AI call to COMMANDER_PHONE
  6. mark_call_done(call_id): UPDATE call_lifecycle SET status='done' WHERE call_id=?
     ← called AFTER all side effects; process crash before this = lease expires and sweeper retries

Startup sweeper (runs every 10s in a FastAPI lifespan background task):
  SELECT * FROM call_lifecycle
  WHERE ended=1 AND status!='done'
    AND (transcript IS NOT NULL OR retry_deadline <= <now>)
  → For each row: attempt claim → extract. Heals calls missed due to restarts or dropped tasks.

Late call.transcribed after status='done': UPDATE incidents SET raw_transcript=? WHERE call_id=?
Do NOT re-run extraction, re-send SMS, or re-trigger commander call.
```

HMAC verification: opt-in guard on `DIAL_WEBHOOK_SECRET` env var (blank = skip).
Once Phase 0 captures real signature headers, implement using those header fields.
Webhook always returns HTTP 200 regardless of outcome (log + discard on failure) — prevents Dial retry storms.

Deliverable: `curl -X POST /webhook/dial` with a real Dial payload → incident stored and SSE fires.

---

## Phase 6 — Outbound Actions (00:30–01:30, 60 min)

**Goal**: close the loop — callers get confirmation, commanders get alerts.

File: `src/dial_client.py`

```python
async def send_confirmation_sms(to: str, incident_id: str):
    # "Your report (#{incident_id}) has been received by the dispatch team.
    #  If you are in immediate danger, call 911. Stay safe."

async def call_commander_alert(to: str, incident: IncidentReport):
    # Outbound AI call with system prompt:
    # "You are SpikeAlert alerting the incident commander.
    #  A CRITICAL incident has been reported at {location}.
    #  {incident.summary}. Immediate response required."
```

Uses Dial Python SDK (or REST API via httpx).

Deliverable: After a test call, SMS arrives on the demo phone within 10 seconds.

---

## Phase 7 — Dashboard (01:30–03:30, 120 min)

**Goal**: dispatcher-grade UI that wows in the demo.

File: `src/dashboard/index.html` + `app.js`

Layout (single-page, no framework):
```
┌─────────────────────────────────────────────────────────┐
│  🚨 SPIKERALERT    [ACTIVATE CRISIS MODE]   Calls: 0    │
├─────────────────────────────────────────────────────────┤
│                                                         │
│  INCIDENT FEED                    SUMMARY STATS        │
│  ┌────────────────────────────┐   ┌──────────────────┐ │
│  │ 🔴 CRITICAL  Building fire │   │ Active: 3        │ │
│  │    123 Main St  2 injuries │   │ Critical: 1      │ │
│  │    2 min ago               │   │ High: 1          │ │
│  ├────────────────────────────┤   │ Medium: 1        │ │
│  │ 🟠 HIGH  Medical emergency │   └──────────────────┘ │
│  │    City Park  unconscious  │                         │
│  │    5 min ago               │   CALL VOLUME          │
│  ├────────────────────────────┤   ████████░░ 8/min     │
│  │ 🟡 MED  Structural damage  │                         │
│  │    Oak Ave bridge          │                         │
│  └────────────────────────────┘                         │
└─────────────────────────────────────────────────────────┘
```

Features:
- SSE listener — incidents appear within 1 second of call ending
- Severity color coding (red/orange/yellow/green)
- Click incident → expanded detail panel with full transcript
- "Activate Crisis Mode" button with visual state change
- Call volume counter (auto-increments as calls come in)
- Auto-scroll to newest incident
- Toast notification for critical severity

Deliverable: Browser tab open, calling the Dial number causes a new card to appear live.

---

## Phase 8 — Demo Seed Data (03:30–04:00, 30 min)

**Goal**: dashboard looks active and realistic even before live demo calls.

File: `seed_demo.py`

Pre-load 5 incidents with varied types, locations, and severities:
- Building fire at 45 Rothschild Blvd, 3 injuries, critical
- Medical emergency at Azrieli Mall, cardiac arrest, high
- Flooding at HaYarkon Park, multiple families stranded, medium
- Vehicle accident on Ayalon Highway, minor injuries, medium
- Suspicious package at Central Station, evacuated, high

Realistic timestamps (15–45 minutes ago).

Deliverable: `python seed_demo.py` → dashboard shows 5 realistic incidents.

---

## Phase 9 — Polish & Hardening (04:00–06:00, 120 min)

**Goal**: demo-proof — nothing breaks during the 6-minute presentation.

- [ ] ngrok already live from Phase 0 — verify URL is still active
- [ ] Test full flow 5 times with real calls from the demo phone
- [ ] Add `/api/demo/replay` endpoint: re-processes a saved `fixtures/` payload, fires full pipeline; use this as a hard fallback if live demo call fails
- [ ] Error handling: malformed webhooks log + return 200 (don't let Dial retry storm), empty transcripts produce partial incident  
- [ ] Mobile-responsive dashboard (judges may look on phones)
- [ ] README with 3-command startup: `pip install -e . && python seed_demo.py && uvicorn src.server:app`
- [ ] Record backup demo video (30 sec) using the replay endpoint in case live call fails
- [ ] Add `DASHBOARD_TOKEN` basic gate (query param) to prevent accidental public access during demo

---

## Phase 10 — Submission (06:00–10:00 buffer / final push)

- [ ] GitHub repo public, clean commits
- [ ] 2-minute demo video (live call → dashboard update)
- [ ] Short description: problem / solution / Dial integration / impact
- [ ] Final test of entire flow from scratch on a clean terminal

---

## Risk Register

| Risk | Likelihood | Mitigation |
|---|---|---|
| Dial webhook URL not reachable | Medium | Use ngrok from day 1, test early |
| Claude extraction returns invalid JSON | Low | Pydantic validation + retry with clearer prompt |
| Call audio quality makes transcript poor | Medium | Test with noisy environment; prompt handles incomplete info |
| Live demo call drops mid-interview | Medium | Pre-record 1 backup call; seed data covers the gap |
| SSE connection drops during demo | Low | Auto-reconnect in app.js with exponential backoff |

---

## Shortcuts if Time Runs Short

Cut in this order — core value stays intact:
1. Skip outbound commander call (Phase 6, 30 min saved)  
2. Replace SSE with 2-second polling in the dashboard (Phase 7 simplification, 20 min saved)  
3. Replace SQLite with an in-memory dict (Phase 2, 20 min saved — loses restart persistence, acceptable for demo)  
4. Skip dedup/clustering logic in `upsert_incident_by_location` — just always insert (Phase 2, 10 min saved)  

Note: HMAC verification is NOT a shortcut candidate — it is built into Phase 5 with an env-var toggle. Leave the `DIAL_WEBHOOK_SECRET` env var unset to effectively skip it during local testing without removing the code.  

**Non-negotiable** (must ship):
- Inbound AI call handled by Dial ✓
- Webhook received and processed ✓  
- Claude extracts structured incident data ✓
- Dashboard shows live incidents ✓
- Outbound SMS confirmation ✓
