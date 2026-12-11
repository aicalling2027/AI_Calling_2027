"""Google Sheets lead import: sources, preview, manual sync and status."""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, status

from app.api.deps import DbSession, Principal, require_permissions
from app.core.constants import Perm
from app.integrations import google_sheets
from app.modules import sheet_sources
from app.schemas.common import MessageResponse
from app.schemas.sheet import (
    SheetPreviewIn,
    SheetPreviewOut,
    SheetSourceIn,
    SheetSourceOut,
    SheetSourcePatch,
    SheetSyncAllOut,
    SheetSyncOut,
)

router = APIRouter(prefix="/sheets", tags=["Google Sheets"])

Reader = Annotated[Principal, Depends(require_permissions(Perm.LEADS_READ))]
Writer = Annotated[Principal, Depends(require_permissions(Perm.LEADS_WRITE))]


@router.get("/status", summary="Google Sheets availability for this deployment")
def sheets_status(principal: Reader, db: DbSession) -> dict[str, object]:
    info = google_sheets.status()
    return {
        "provider": google_sheets.PROVIDER,
        "auth_mode": info["auth_mode"],
        "env_sheet_configured": info["configured"],
        "sources": sheet_sources.count_sources(db, principal.organization),
    }


@router.get("/sources", summary="List this workspace's sheet sources")
def list_sources(principal: Reader, db: DbSession) -> dict[str, list[SheetSourceOut]]:
    return {"items": sheet_sources.list_sources(db, principal.organization)}


@router.post(
    "/sources",
    response_model=SheetSourceOut,
    status_code=status.HTTP_201_CREATED,
    summary="Add a sheet source",
)
def add_source(
    payload: SheetSourceIn, principal: Writer, db: DbSession
) -> SheetSourceOut:
    return sheet_sources.add_source(
        db, principal.organization, payload, user_id=principal.user_id
    )


@router.patch(
    "/sources/{source_id}",
    response_model=SheetSourceOut,
    summary="Update a sheet source",
)
def update_source(
    source_id: str, payload: SheetSourcePatch, principal: Writer, db: DbSession
) -> SheetSourceOut:
    return sheet_sources.update_source(db, principal.organization, source_id, payload)


@router.delete(
    "/sources/{source_id}",
    response_model=MessageResponse,
    summary="Delete a sheet source",
)
def delete_source(
    source_id: str, principal: Writer, db: DbSession
) -> MessageResponse:
    remaining = sheet_sources.delete_source(db, principal.organization, source_id)
    return MessageResponse(message=f"Sheet removed. {remaining} source(s) remain.")


@router.post(
    "/preview",
    response_model=SheetPreviewOut,
    summary="Test a sheet link and preview its rows",
)
def preview_sheet(payload: SheetPreviewIn, principal: Reader) -> SheetPreviewOut:
    return sheet_sources.preview_sheet(payload)


@router.post(
    "/sync",
    response_model=SheetSyncAllOut,
    summary="Import every sheet source now",
)
def sync_all(principal: Writer, db: DbSession) -> SheetSyncAllOut:
    return sheet_sources.sync_all(
        db, principal.organization, user_id=principal.user_id
    )


@router.post(
    "/sources/{source_id}/sync",
    response_model=SheetSyncOut,
    summary="Import a sheet source now",
)
def sync_source(
    source_id: str, principal: Writer, db: DbSession
) -> SheetSyncOut:
    return sheet_sources.sync_source(
        db, principal.organization, source_id, user_id=principal.user_id
    )
