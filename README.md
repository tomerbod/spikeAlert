# SpikeAlert

AI crisis triage for police and dispatch forces. When a disaster overwhelms dispatchers, callers are routed to a Dial AI voice agent that collects incident data and feeds a real-time dispatcher dashboard — so no call is missed.

Built for the [Dial](https://getdial.ai) hackathon, June 2026.

---

## 3-command startup

```bash
pip install -e ".[dev]"
python seed_demo.py
uvicorn src.server:app --reload
```

Then open http://localhost:8000 — the dispatcher dashboard loads with 5 demo incidents.

---

## How it works

1. **Crisis activated** — dispatcher hits "ACTIVATE CRISIS MODE" on the dashboard
2. **Callers ring in** — they're answered by the Dial AI agent (`+972765675913`), which conducts a structured bilingual (Hebrew/English) triage interview
3. **Webhook fires** — when the call ends, Dial sends a `call.ended` + `call.transcribed` event to `/webhook/dial`
4. **GPT-4o extracts** — the transcript is parsed into a structured `IncidentReport`: location, type, severity, injuries, hazards
5. **Dashboard updates live** — a Server-Sent Events stream pushes each new incident to all open browser tabs within ~1 second
6. **Caller confirmed** — an outbound SMS is sent back to the caller confirming their report was received
7. **Commander alerted** — for CRITICAL incidents, an outbound AI call is placed to the on-call commander

---

## Demo replay (no live call needed)

POST to `/api/demo/replay` to inject a synthetic incident through the full pipeline:

```bash
curl -X POST http://localhost:8000/api/demo/replay \
  -H "Authorization: Bearer spikealert" \
  -H "Content-Type: application/json" \
  -d '{"scenario": "fire"}'
```

Scenarios: `fire` | `medical` | `shooting` | `flood` | `structural`

---

## Environment

Copy `.env.example` to `.env` and fill in your keys:

```
DIAL_API_KEY=sk_live_...
DIAL_NUMBER_ID=...
DIAL_PHONE_NUMBER=+972765675913
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o
COMMANDER_PHONE=+972...
DASHBOARD_TOKEN=spikealert
```

The dashboard "Activate Crisis Mode" button prompts for the `DASHBOARD_TOKEN` and stores it in localStorage.

---

## Architecture

```
Dial voice agent → webhook → FastAPI server → GPT-4o extractor → SQLite
                                     ↓
                             SSE broadcast → dispatcher dashboard
                                     ↓
                        outbound SMS (caller) + AI call (commander)
```

- **`src/server.py`** — FastAPI app, webhook handler, SSE stream
- **`src/extractor.py`** — OpenAI structured extraction pipeline
- **`src/database.py`** — async SQLite with exactly-once processing lease
- **`src/dial_client.py`** — outbound SMS and AI call via Dial REST API
- **`src/models.py`** — Pydantic data models
- **`src/dashboard/`** — single-file dark-mode dispatcher UI

---

## Running tests

```bash
pytest src/
```
