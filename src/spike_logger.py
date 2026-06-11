"""Phase 0 spike: log every inbound webhook to fixtures/ for payload discovery.
Run bound to 127.0.0.1 only — do NOT expose with --host 0.0.0.0.
"""
import json
import time
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse

app = FastAPI()
FIXTURES = Path(__file__).resolve().parents[1] / "fixtures"
FIXTURES.mkdir(exist_ok=True)


@app.post("/webhook/dial")
async def log_webhook(request: Request):
    body = await request.body()
    payload: dict = {
        "headers": dict(request.headers),
        "body_raw": body.decode("utf-8", errors="replace"),
        "body_json": None,
        "body_json_error": None,
    }
    try:
        payload["body_json"] = json.loads(body)
    except json.JSONDecodeError as exc:
        payload["body_json_error"] = str(exc)

    ts = time.time_ns()
    event_type = "unknown"
    if isinstance(payload["body_json"], dict):
        event_type = payload["body_json"].get("type", "unknown").replace(".", "_")

    fname = FIXTURES / f"{event_type}_{ts}.json"
    fname.write_text(json.dumps(payload, indent=2))
    print(f"[spike] saved {fname}")
    return JSONResponse({"ok": True})


@app.get("/health")
async def health():
    return {"status": "ok"}
