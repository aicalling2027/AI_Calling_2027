"""In-process auto-sync for Google Sheet sources.

The API normally runs as ``python app.py`` without a Celery beat process, so
this poll lives inside the API process: every tick it asks the module which
sources are due and imports them. Production deployments that run several
workers can set ``SHEETS_AUTOSYNC_ENABLED=false`` (except on one process) to
avoid duplicate imports - the bulk import dedupes by phone either way.
"""

from __future__ import annotations

import asyncio

from app.core.config import settings
from app.core.logging import get_logger
from app.database.session import session_scope
from app.modules import sheet_sources

logger = get_logger(__name__)


async def autosync_loop() -> None:
    """Run until cancelled; each tick is a short blocking call pushed to a thread."""
    tick = max(15, settings.sheets_autosync_tick_seconds)
    logger.info("google_sheets_autosync_started", interval_seconds=tick)
    while True:
        try:
            await asyncio.sleep(tick)
            synced = await asyncio.to_thread(run_tick)
            if synced:
                logger.info("google_sheets_autosync_tick", synced=synced)
        except asyncio.CancelledError:
            logger.info("google_sheets_autosync_stopped")
            raise
        except Exception:  # noqa: BLE001 - the loop must survive one bad tick
            logger.exception("google_sheets_autosync_tick_failed")


def run_tick() -> int:
    with session_scope() as db:
        return sheet_sources.sync_due(db)
