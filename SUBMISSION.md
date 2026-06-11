# SpikeAlert — Hackathon Submission

## The Problem

During a mass-casualty event, incoming call volume spikes 10-20× in minutes. Dispatchers get overwhelmed and calls go unanswered — people reporting fires, injuries, or armed threats hit a busy signal. Every missed call is a delayed response.

## The Solution

SpikeAlert is an AI-powered crisis triage layer that sits in front of dispatch. When crisis mode is activated, all incoming calls are answered by a Dial AI voice agent that conducts a structured Hebrew/English triage interview. The extracted incident data appears on a real-time dispatcher dashboard within seconds — so no call is ever missed, even when every human dispatcher is occupied.

## How It Uses Dial

- **Inbound AI voice agent** — the Dial number (`+972765675913`) runs a bilingual triage prompt via `inboundInstruction`. Callers are asked: location, incident type, injuries, hazards, callback number.
- **Webhooks** — `call.ended` and `call.transcribed` events are received at `/webhook/dial`. A state machine in SQLite ensures exactly-once processing even across server restarts.
- **Outbound SMS** — after extraction, Dial sends a confirmation SMS to the caller: "Your report has been received by the dispatch team."
- **Outbound AI call** — for CRITICAL severity incidents, Dial places an outbound AI call to the on-call commander with a briefing prompt.

## Architecture

```
Caller → Dial voice agent → webhook → FastAPI + GPT-4o extractor
                                              ↓
                              SQLite (exactly-once lease)
                                              ↓
                              SSE → dispatcher dashboard (real-time)
                                              ↓
                     outbound SMS (caller) + AI call (commander)
```

## Demo Flow

1. Dispatcher opens `http://localhost:8000` — sees pre-seeded incidents
2. Dispatcher clicks **ACTIVATE CRISIS MODE** → banner flashes red
3. Someone calls `+972765675913` → Dial AI answers, conducts triage in Hebrew or English
4. Within ~3 seconds of call end → new incident card appears live on dashboard
5. Caller receives SMS confirmation; if CRITICAL, commander gets an AI briefing call
6. Fallback: `POST /api/demo/replay` replays any scenario without a live call

## Startup

```bash
pip install -e ".[dev]"
cp .env.example .env   # fill in DIAL_API_KEY, OPENAI_API_KEY, DASHBOARD_TOKEN
python seed_demo.py
uvicorn src.server:app --reload
```

## Impact

SpikeAlert turns a crisis communications bottleneck into a structured, queryable incident feed. Dispatchers get a prioritized, real-time picture of what's happening across the city — even when 200 people are calling at once.
