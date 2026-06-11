"""Phase 6 stub — outbound SMS and commander calls via Dial.
Filled in during Phase 6. These functions are called by the webhook server
after a successful incident extraction.
"""
from __future__ import annotations

import logging
import os

import httpx

from .models import IncidentReport

logger = logging.getLogger("spikealert.dial_client")

_DIAL_BASE = "https://api.getdial.ai"


async def send_confirmation_sms(to: str, incident_id: str) -> None:
    """Send an SMS confirmation to the caller after their report is received."""
    api_key = os.environ.get("DIAL_API_KEY", "")
    if not api_key:
        logger.warning("DIAL_API_KEY not set — skipping SMS to %s", to)
        return

    message = (
        f"SpikeAlert: Your emergency report #{incident_id[:8]} has been received "
        f"by the dispatch team. If you are in immediate danger, call 112. Stay safe."
    )
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(
            f"{_DIAL_BASE}/api/v1/messages",
            headers={"Authorization": f"Bearer {api_key}"},
            json={"to": to, "body": message},
        )
        r.raise_for_status()
        logger.info("SMS sent to %s (incident %s)", to, incident_id)


async def call_commander_alert(to: str, incident: IncidentReport) -> None:
    """Place an outbound AI call to the incident commander for critical incidents."""
    api_key = os.environ.get("DIAL_API_KEY", "")
    if not api_key:
        logger.warning("DIAL_API_KEY not set — skipping commander call to %s", to)
        return

    from_number = os.environ.get("DIAL_PHONE_NUMBER", "")
    system_prompt = (
        f"You are SpikeAlert alerting the incident commander. "
        f"A CRITICAL incident has been reported. "
        f"Location: {incident.location.raw_text}. "
        f"Incident: {incident.summary}. "
        f"Injuries reported: {incident.injuries_estimated or 'unknown'}. "
        f"Immediate response is required. Ask if the commander has received the alert and needs any details."
    )
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.post(
            f"{_DIAL_BASE}/api/v1/calls",
            headers={"Authorization": f"Bearer {api_key}"},
            json={
                "to": to,
                "from": from_number,
                "systemPrompt": system_prompt,
            },
        )
        r.raise_for_status()
        logger.info("commander call initiated to %s for incident %s", to, incident.call_id)
