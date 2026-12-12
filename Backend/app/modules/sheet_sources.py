"""Tenant Google Sheet sources and their lead sync.

Each organization has at most one ``google_sheets`` integration row (the table
enforces one row per provider), so the configured spreadsheets live in
``Integration.config["sources"]`` as a JSON list. Imported rows go through the
normal lead bulk import, which keeps phone normalisation and dedupe identical
to every other ingest path.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any
from uuid import uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

from app.core.constants import IntegrationStatus, LeadSource
from app.core.exceptions import NotFoundError, ProviderError, ValidationError
from app.core.logging import get_logger
from app.database.base import utcnow
from app.database.models import Integration, Organization
from app.integrations import google_sheets
from app.modules import leads as leads_module
from app.schemas.lead import BulkLeadImport, BulkLeadItem
from app.schemas.sheet import (
    SheetPreviewIn,
    SheetPreviewOut,
    SheetSourceIn,
    SheetSourceOut,
    SheetSourcePatch,
    SheetSyncAllOut,
    SheetSyncOut,
)

logger = get_logger(__name__)

PROVIDER = "google_sheets"


# ---------------------------------------------------------------------------
# Storage helpers
# ---------------------------------------------------------------------------
def _integration(db: Session, organization_id: str) -> Integration | None:
    return db.execute(
        select(Integration).where(
            Integration.organization_id == organization_id,
            Integration.provider == PROVIDER,
        )
    ).scalar_one_or_none()


def _ensure_integration(db: Session, organization: Organization) -> Integration:
    row = _integration(db, organization.id)
    if row is None:
        row = Integration(
            organization_id=organization.id,
            provider=PROVIDER,
            name="Google Sheets",
            category="marketing",
            status=str(IntegrationStatus.CONNECTED),
            config={"sources": []},
        )
        db.add(row)
        db.flush()
    if not isinstance(row.config, dict):
        row.config = {}
    if not isinstance(row.config.get("sources"), list):
        row.config["sources"] = []
    return row


def _sources(row: Integration) -> list[dict[str, Any]]:
    return list(row.config.get("sources") or [])


def _touch(row: Integration) -> None:
    # A JSON column is not mutation-tracked, and a shallow copy still shares the
    # nested ``sources`` list with the loaded value, so SQLAlchemy sees no change.
    # Forcing the column dirty makes the UPDATE always reach the database.
    if row.config is None:
        row.config = {}
    flag_modified(row, "config")


def _persist(db: Session, row: Integration) -> None:
    _touch(row)
    db.commit()
    db.refresh(row)


def _find(sources: list[dict[str, Any]], source_id: str) -> dict[str, Any]:
    for source in sources:
        if source.get("id") == source_id:
            return source
    raise NotFoundError(f"Unknown sheet source '{source_id}'.")


def _clean_mapping(raw: dict[str, str] | None) -> dict[str, str]:
    """Keep only known fields, pointed at real header names."""
    if not raw:
        return {}
    cleaned: dict[str, str] = {}
    for field, header in raw.items():
        if field not in google_sheets.FIELD_KEYS:
            continue
        value = str(header or "").strip().lower()
        if value:
            cleaned[field] = value
    return cleaned


def _out(source: dict[str, Any]) -> SheetSourceOut:
    return SheetSourceOut.model_validate(source)


# ---------------------------------------------------------------------------
# CRUD
# ---------------------------------------------------------------------------
def list_sources(db: Session, organization: Organization) -> list[SheetSourceOut]:
    row = _integration(db, organization.id)
    return [_out(source) for source in (_sources(row) if row else [])]


def count_sources(db: Session, organization: Organization) -> int:
    row = _integration(db, organization.id)
    return len(_sources(row)) if row else 0


def add_source(
    db: Session, organization: Organization, payload: SheetSourceIn, *, user_id: str | None
) -> SheetSourceOut:
    spreadsheet_id = google_sheets.extract_spreadsheet_id(payload.sheet_url)
    if not spreadsheet_id:
        raise ValidationError("That does not look like a Google Sheet link.")

    row = _ensure_integration(db, organization)
    tab = (payload.tab or "").strip() or google_sheets.extract_sheet_name(
        payload.sheet_url
    )
    gid = (payload.gid or "").strip() or google_sheets.extract_gid(payload.sheet_url)
    source = {
        "id": uuid4().hex[:12],
        "label": (payload.label or "").strip()
        or tab
        or f"Sheet {len(_sources(row)) + 1}",
        "sheet_url": payload.sheet_url.strip(),
        "spreadsheet_id": spreadsheet_id,
        "tab": tab or None,
        "gid": gid or None,
        "auto_sync": bool(payload.auto_sync),
        "interval_minutes": int(payload.interval_minutes),
        "mapping": _clean_mapping(payload.mapping),
        "last_synced_at": None,
        "last_status": None,
        "last_imported": 0,
        "last_skipped": 0,
        "last_error": None,
        "created_at": utcnow().isoformat(timespec="seconds"),
    }
    row.config["sources"].append(source)
    row.status = str(IntegrationStatus.CONNECTED)
    row.connected_by = user_id or row.connected_by
    row.last_error = None
    _persist(db, row)
    return _out(source)


def update_source(
    db: Session,
    organization: Organization,
    source_id: str,
    patch: SheetSourcePatch,
) -> SheetSourceOut:
    row = _integration(db, organization.id)
    if row is None:
        raise NotFoundError(f"Unknown sheet source '{source_id}'.")
    source = _find(_sources(row), source_id)

    data = patch.model_dump(exclude_unset=True)
    if "sheet_url" in data and data["sheet_url"]:
        spreadsheet_id = google_sheets.extract_spreadsheet_id(data["sheet_url"])
        if not spreadsheet_id:
            raise ValidationError("That does not look like a Google Sheet link.")
        source["sheet_url"] = data["sheet_url"].strip()
        source["spreadsheet_id"] = spreadsheet_id
        if "gid" not in data:
            # A new link usually carries its own tab; do not keep a stale gid.
            source["gid"] = google_sheets.extract_gid(data["sheet_url"])
        if "tab" not in data and not source.get("tab"):
            source["tab"] = google_sheets.extract_sheet_name(data["sheet_url"])
    if "label" in data and data["label"] is not None:
        source["label"] = data["label"].strip() or source.get("label") or "Sheet"
    for key in ("tab", "gid"):
        if key in data:
            source[key] = (data[key] or "").strip() or None
    if "mapping" in data:
        source["mapping"] = _clean_mapping(data["mapping"])
    if "auto_sync" in data and data["auto_sync"] is not None:
        source["auto_sync"] = bool(data["auto_sync"])
    if "interval_minutes" in data and data["interval_minutes"] is not None:
        source["interval_minutes"] = int(data["interval_minutes"])

    _persist(db, row)
    return _out(source)


def delete_source(db: Session, organization: Organization, source_id: str) -> int:
    row = _integration(db, organization.id)
    if row is None:
        raise NotFoundError(f"Unknown sheet source '{source_id}'.")
    sources = _sources(row)
    _find(sources, source_id)
    row.config["sources"] = [item for item in sources if item.get("id") != source_id]
    _persist(db, row)
    return len(row.config["sources"])


# ---------------------------------------------------------------------------
# Preview and sync
# ---------------------------------------------------------------------------
def preview_sheet(payload: SheetPreviewIn) -> SheetPreviewOut:
    spreadsheet_id = google_sheets.extract_spreadsheet_id(payload.sheet_url)
    if not spreadsheet_id:
        raise ValidationError("That does not look like a Google Sheet link.")
    try:
        data = google_sheets.preview(
            spreadsheet_id, sheet_name=payload.tab, gid=payload.gid
        )
    except google_sheets.SheetFetchError as exc:
        raise ProviderError(
            f"Could not read that sheet: {exc}", details={"provider": PROVIDER}
        ) from exc
    return SheetPreviewOut.model_validate(data)


def sync_source(
    db: Session, organization: Organization, source_id: str, *, user_id: str | None
) -> SheetSyncOut:
    row = _integration(db, organization.id)
    if row is None:
        raise NotFoundError(f"Unknown sheet source '{source_id}'.")
    source = _find(_sources(row), source_id)
    return _run_sync(db, organization, row, source, user_id=user_id)


def sync_all(
    db: Session, organization: Organization, *, user_id: str | None
) -> SheetSyncAllOut:
    """Import every source now, one failure not stopping the rest.

    Sources are re-read per iteration: each sync persists (and expires) the
    integration row, so a snapshot taken up front would lose later status marks.
    """
    row = _integration(db, organization.id)
    if row is None:
        return SheetSyncAllOut()

    summary = SheetSyncAllOut()
    for source_id in [item.get("id") for item in _sources(row)]:
        source = _find(_sources(row), source_id)
        try:
            out = _run_sync(db, organization, row, source, user_id=user_id)
        except Exception as exc:  # noqa: BLE001 - report, do not abort the batch
            summary.failed += 1
            message = str(exc)
            summary.results.append(
                {
                    "source_id": source_id,
                    "label": source.get("label"),
                    "imported": 0,
                    "skipped": 0,
                    "status": "failed",
                    "error": message,
                }
            )
            try:
                db.rollback()
                _mark(_find(_sources(row), source_id), status="failed", error=message[:500])
                _persist(db, row)
            except Exception:  # noqa: BLE001 - the summary already says it failed
                logger.exception("google_sheets_mark_failed_error", source=source_id)
            continue

        summary.synced += 1
        summary.imported += out.imported
        summary.skipped += out.skipped
        summary.results.append(
            {
                "source_id": source_id,
                "label": out.source.label,
                "imported": out.imported,
                "skipped": out.skipped,
                "status": "success",
            }
        )
    return summary


def _run_sync(
    db: Session,
    organization: Organization,
    row: Integration,
    source: dict[str, Any],
    *,
    user_id: str | None,
) -> SheetSyncOut:
    try:
        records = google_sheets.fetch_rows_strict(
            source.get("spreadsheet_id") or source.get("sheet_url"),
            sheet_name=source.get("tab"),
            gid=source.get("gid"),
        )
        leads = google_sheets.to_leads(records, mapping=source.get("mapping") or None)
        if not leads:
            # The import contract requires at least one lead; a sheet that parsed
            # but has no usable phone number is a normal, successful no-op.
            _mark(source, status="success", imported=0, skipped=len(records))
            _persist(db, row)
            return SheetSyncOut(imported=0, skipped=len(records), source=_out(source))
        items = [BulkLeadItem(**record) for record in leads]
        payload = BulkLeadImport(
            leads=items,
            source=LeadSource.GOOGLE_SHEETS,
            source_detail=source.get("label") or "google_sheets",
        )
        result = leads_module.bulk_import(db, organization, payload, user_id=user_id)
    except google_sheets.SheetFetchError as exc:
        _mark(source, status="failed", error=str(exc))
        _persist(db, row)
        raise ProviderError(
            f"Could not read that sheet: {exc}", details={"source_id": source["id"]}
        ) from exc

    _mark(source, status="success", imported=result.created, skipped=result.skipped)
    _persist(db, row)
    return SheetSyncOut(imported=result.created, skipped=result.skipped, source=_out(source))


def _mark(
    source: dict[str, Any],
    *,
    status: str,
    imported: int = 0,
    skipped: int = 0,
    error: str | None = None,
) -> None:
    source["last_synced_at"] = utcnow().isoformat(timespec="seconds")
    source["last_status"] = status
    source["last_imported"] = imported
    source["last_skipped"] = skipped
    source["last_error"] = error


# ---------------------------------------------------------------------------
# Auto-sync (called from the in-process scheduler)
# ---------------------------------------------------------------------------
def sync_due(db: Session) -> int:
    """Import every source whose auto-sync interval has elapsed."""
    rows = db.execute(
        select(Integration).where(Integration.provider == PROVIDER)
    ).scalars().all()
    now = utcnow()
    synced = 0

    for row in rows:
        organization = db.get(Organization, row.organization_id)
        if organization is None:
            continue
        for source in _sources(row):
            if not source.get("auto_sync") or not _is_due(source, now):
                continue
            try:
                _run_sync(db, organization, row, source, user_id=None)
                synced += 1
            except Exception:  # noqa: BLE001 - one bad sheet must not stop the rest
                logger.exception("google_sheets_autosync_failed", source=source.get("id"))
    return synced


def _is_due(source: dict[str, Any], now: datetime) -> bool:
    last = source.get("last_synced_at")
    interval = int(source.get("interval_minutes") or 5)
    if not last:
        return True
    try:
        return datetime.fromisoformat(str(last)) + timedelta(minutes=interval) <= now
    except ValueError:
        return True
