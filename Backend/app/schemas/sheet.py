"""Google Sheet source and preview contracts."""

from __future__ import annotations

from pydantic import Field

from app.schemas.common import APIModel


class SheetSourceIn(APIModel):
    """Add a spreadsheet this workspace imports leads from."""

    label: str | None = Field(default=None, max_length=120)
    sheet_url: str = Field(min_length=5, max_length=512)
    tab: str | None = Field(default=None, max_length=120)
    gid: str | None = Field(default=None, max_length=24)
    auto_sync: bool = False
    interval_minutes: int = Field(default=5, ge=1, le=1440)
    #: Field -> sheet header overrides, e.g. ``{"phone": "mobile number"}``.
    mapping: dict[str, str] = Field(default_factory=dict)


class SheetSourcePatch(APIModel):
    label: str | None = Field(default=None, max_length=120)
    sheet_url: str | None = Field(default=None, min_length=5, max_length=512)
    tab: str | None = Field(default=None, max_length=120)
    gid: str | None = Field(default=None, max_length=24)
    auto_sync: bool | None = None
    interval_minutes: int | None = Field(default=None, ge=1, le=1440)
    #: Send ``{}`` to go back to automatic column detection.
    mapping: dict[str, str] | None = None


class SheetSourceOut(APIModel):
    id: str
    label: str
    sheet_url: str
    spreadsheet_id: str
    tab: str | None = None
    gid: str | None = None
    auto_sync: bool = False
    interval_minutes: int = 5
    mapping: dict[str, str] = Field(default_factory=dict)
    last_synced_at: str | None = None
    last_status: str | None = None
    last_imported: int = 0
    last_skipped: int = 0
    last_error: str | None = None
    created_at: str | None = None


class SheetPreviewIn(APIModel):
    sheet_url: str = Field(min_length=5, max_length=512)
    tab: str | None = Field(default=None, max_length=120)
    gid: str | None = Field(default=None, max_length=24)


class SheetPreviewOut(APIModel):
    spreadsheet_id: str | None = None
    sheet_name: str | None = None
    gid: str | None = None
    headers: list[str] = Field(default_factory=list)
    mapping: dict[str, str] = Field(default_factory=dict)
    sample: list[dict] = Field(default_factory=list)
    total_rows: int = 0
    callable_rows: int = 0
    skipped_rows: int = 0


class SheetSyncOut(APIModel):
    imported: int
    skipped: int
    source: SheetSourceOut


class SheetSyncAllOut(APIModel):
    imported: int = 0
    skipped: int = 0
    synced: int = 0
    failed: int = 0
    results: list[dict] = Field(default_factory=list)
