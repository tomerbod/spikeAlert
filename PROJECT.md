# SpikeAlert — AI Crisis Triage for Emergency Dispatch

> "When hundreds call and only ten can answer — the AI picks up."

## The Problem

During mass-casualty events (building fires, earthquakes, shootings, floods), 911 dispatch centers and police operations rooms are instantly overwhelmed. A center with 10 dispatchers might receive 500 simultaneous calls within the first 2 minutes of a crisis. Most callers are placed on hold or dropped. Critical information — exact location, number of casualties, fire spread direction — never reaches the incident commander.

**The gap**: there are more witnesses with information than there are humans to collect it.

## The Solution

SpikeAlert is a one-click crisis triage system for dispatch centers. When a major incident is activated:

1. Dispatch centers forward overflowing calls (or publish a crisis number) to the SpikeAlert Dial number
2. An AI voice agent — always available, infinitely scalable — answers every call immediately
3. The agent conducts a calm, structured triage interview (adapts to the caller's language)
4. Every call's intelligence is extracted and aggregated in real-time on a dispatcher dashboard

Dispatchers stop answering redundant calls and start reading structured incident reports.

## How It Works

```
Caller dials crisis number
        │
        ▼
  Dial AI Voice Agent
  (inboundInstruction prompt)
  ┌─────────────────────────────┐
  │ • Confirms caller is safe   │
  │ • Collects exact location   │
  │ • Type of incident          │
  │ • Estimated injuries        │
  │ • Immediate hazards         │
  │ • Caller contact info       │
  └─────────────────────────────┘
        │  call.ended webhook
        ▼
  SpikeAlert Backend (FastAPI)
  ┌─────────────────────────────┐
  │ Claude extracts structured  │
  │ data from transcript        │
  │ → Incident record created   │
  │ → SMS sent to caller        │
  └─────────────────────────────┘
        │
        ▼
  Dispatcher Dashboard (real-time)
  ┌─────────────────────────────┐
  │ Live incident feed          │
  │ Auto-deduplicated reports   │
  │ Severity scoring            │
  │ Grouped by incident type    │
  └─────────────────────────────┘
```

## Dial Integration (the spine of the system)

| Dial Capability | How SpikeAlert Uses It |
|---|---|
| **Inbound AI Voice Calls** | Every public caller is answered by the AI agent using a purpose-built `inboundInstruction` crisis triage prompt |
| **Call Transcripts** (`call.transcribed` event) | Full conversation fed to Claude for structured data extraction |
| **Webhooks** (`call.ended`) | Real-time pipeline trigger — each completed call fires the extraction + dashboard update |
| **Outbound SMS** | Confirmation sent to callers: "Your report has been received by the dispatch team. If in immediate danger, call 911." |
| **Outbound AI Calls** | Critical alert calls pushed to incident commander's phone when severity threshold is crossed |
| **Dial Event Stream** | Backend consumes Dial's event stream to receive `call.ended` / `call.transcribed` in real time |

Dial is not a feature — it is the entire input channel. Without the phone number, the product does not exist.

## Technical Stack

| Layer | Technology |
|---|---|
| Voice intake | Dial inbound AI voice agent |
| Webhook server | Python / FastAPI |
| Transcript intelligence | Anthropic Claude (claude-sonnet-4-6) |
| Storage | SQLite (demo) / PostgreSQL (production) |
| Dashboard | HTML + vanilla JS + Server-Sent Events |
| Outbound alerts | Dial SMS + Dial outbound AI calls |
| Deploy | Single Python process, runs locally or on Fly.io |

## Judging Criteria Mapping

**Real-World Impact & Market Potential**
- Clear buyer: municipal emergency management, private security operations, event safety
- Quantifiable value: 10x more callers served per dispatcher-minute during crisis peaks
- Every major city has this problem — it surfaced in Hurricane Katrina, 2016 Orlando, 2023 Lahaina

**Technical Execution & Depth of Dial Integration**
- Inbound voice + webhooks + outbound SMS + event stream — multiple primitives used
- Claude extraction pipeline produces typed, validated incident records
- Live dashboard powered by real webhook data, not mocks

**Innovation & Phone-Native Creativity**
- Phone is the *only* channel that works at scale during crisis — people don't tweet from burning buildings
- The AI agent as a distributed human substitute, not a chatbot
- Crowd-sourced incident intelligence via voice, aggregated into command-level situational awareness

## Demo Flow (6 minutes)

1. Activate crisis mode on dashboard (one button)
2. Call the Dial number from a mobile phone — live, not recorded
3. AI agent answers, conducts triage interview
4. Hang up → within 3 seconds: incident card appears on dashboard
5. Call again with the same location scenario — dashboard deduplicates (updates same incident rather than adding a duplicate)
6. Show outbound SMS received on the caller's phone: confirmation message
7. Trigger critical threshold → outbound AI call fires to "incident commander" number
8. Dashboard shows 3–5 pre-seeded incidents + 2 live ones from the demo calls

## Repo Structure

```
spikeAlert/
├── src/
│   ├── server.py          # FastAPI: webhook receiver + SSE + REST API
│   ├── extractor.py       # Claude: transcript → structured IncidentReport
│   ├── models.py          # Pydantic: IncidentReport, Call, ActivationState
│   ├── database.py        # SQLite via aiosqlite
│   ├── dial_client.py     # Dial SDK wrapper (outbound SMS + calls)
│   └── dashboard/
│       ├── index.html     # Dispatcher dashboard UI
│       └── app.js         # SSE listener + incident rendering
├── dial_setup.sh          # One-shot: configure number inboundInstruction + webhook
├── seed_demo.py           # Pre-load realistic demo incidents
├── PROJECT.md
├── EXECUTION_PLAN.md
└── pyproject.toml
```
