from __future__ import annotations

import logging

import httpx

logger = logging.getLogger("spikealert.geocoder")

_URL = "https://nominatim.openstreetmap.org/search"
_HEADERS = {"User-Agent": "SpikeAlert/1.0 emergency-triage-hackathon"}


async def geocode(location_text: str) -> tuple[float, float] | None:
    """Return (lat, lon) for a location string, biased to Israel. None on failure."""
    if not location_text or location_text.strip().lower() in ("unknown", ""):
        return None
    query = location_text.strip()
    # Append "Israel" if no obvious country hint present
    if "ישראל" not in query and "israel" not in query.lower():
        query = query + ", Israel"
    try:
        async with httpx.AsyncClient(timeout=8) as client:
            r = await client.get(
                _URL,
                params={"q": query, "format": "json", "limit": 1, "addressdetails": 0},
                headers=_HEADERS,
            )
            r.raise_for_status()
            results = r.json()
            if results:
                return float(results[0]["lat"]), float(results[0]["lon"])
    except Exception as exc:
        logger.warning("geocoding failed for '%s': %s", location_text, exc)
    return None
