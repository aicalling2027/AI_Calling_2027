"""Google Sheets adapter - imports leads from a spreadsheet.

Two access modes are supported, in priority order:

1. **Access token** - ``GOOGLE_SHEETS_CREDENTIALS_JSON`` holds either an OAuth
   access token or a JSON object with an ``access_token`` field (produced by
   ``gcloud auth print-access-token`` or a server-side refresh job). Uses the
   Sheets v4 ``values`` API.
2. **Public / link-shared sheet** - falls back to Google's CSV export endpoint,
   which needs no credentials at all. Perfect for demos and internal sheets.

A service-account key file cannot be exchanged for a token here because that
requires RSA signing; run a tiny token-refresh job (or n8n) and store the
access token instead.
"""

from __future__ import annotations

import csv
import io
import json
import re
from typing import Any

import httpx

from app.core.config import settings
from app.core.logging import get_logger
from app.utils.phone import normalise_phone
from app.utils.text import collapse_whitespace

logger = get_logger(__name__)

PROVIDER = "google_sheets"

_SHEET_URL = re.compile(r"/spreadsheets/d/([a-zA-Z0-9-_]+)")


class SheetFetchError(Exception):
    """The sheet could not be read: wrong link, private sheet or provider outage.

    The lead-import endpoint keeps its historical "empty list" behaviour through
    ``fetch_rows``; the dashboard preview and sync call ``fetch_rows_strict`` so
    the user is told why a sheet produced nothing.
    """

NAME_KEYS = (
    "name",
    "full name",
    "fullname",
    "customer",
    "customer name",
    "candidate",
    "student",
    "lead name",
)
PHONE_KEYS = (
    "phone",
    "mobile",
    "phone number",
    "mobile number",
    "contact number",
    "contact",
    "whatsapp",
    "number",
    "mobile no",
    "phone no",
)
EMAIL_KEYS = ("email", "email id", "e-mail", "mail")
CITY_KEYS = ("city", "location", "town", "address")
COMPANY_KEYS = ("company", "organisation", "organization", "business")
#: Same vocabulary the reference sheet workflows rely on: course interest is
#: spelled "interst" in several exports, and remarks/updates describe the call.
COURSE_KEYS = ("interested", "interest", "interst", "course", "which sap module", "module", "program")
REMARK_KEYS = ("remark", "remarks", "notes", "note", "comment", "comments", "update", "outcome")
ID_KEYS = ("id", "lead id", "lead_id", "l:")

#: Field name -> the header vocabulary that recognises it.
FIELD_KEYS: dict[str, tuple[str, ...]] = {
    "name": NAME_KEYS,
    "phone": PHONE_KEYS,
    "email": EMAIL_KEYS,
    "city": CITY_KEYS,
    "company": COMPANY_KEYS,
    "course": COURSE_KEYS,
    "remarks": REMARK_KEYS,
    "id": ID_KEYS,
}


def configured() -> bool:
    return settings.enabled(
        settings.google_sheets_credentials_json
    ) or settings.enabled(settings.google_sheets_spreadsheet_id)


def _access_token() -> str | None:
    raw = (settings.google_sheets_credentials_json or "").strip()
    if not raw:
        return None
    if raw.startswith("{"):
        try:
            payload = json.loads(raw)
        except json.JSONDecodeError:
            return None
        token = payload.get("access_token") or payload.get("token")
        return str(token) if token else None
    return raw if raw.count(".") < 2 else None  # a JWT cannot be used directly


def extract_spreadsheet_id(value: str | None = None) -> str | None:
    """Accept a raw id or a full Google Sheets URL."""
    candidate = (value or settings.google_sheets_spreadsheet_id or "").strip()
    if not candidate:
        return None
    match = _SHEET_URL.search(candidate)
    if match:
        return match.group(1)
    # Anything else shaped like a URL is not a sheet; only a bare id may pass.
    return None if "://" in candidate else candidate


_GID_RE = re.compile(r"[#&?]gid=(\d+)")
_SHEET_PARAM_RE = re.compile(r"[#&?]sheet=([^&#]+)")


def extract_gid(value: str | None) -> str | None:
    """The ``gid`` a copied sheet URL carries (``#gid=12345``)."""
    match = _GID_RE.search(value or "")
    return match.group(1) if match else None


def extract_sheet_name(value: str | None) -> str | None:
    """The tab name a copied URL sometimes carries (``&sheet=Leads``)."""
    match = _SHEET_PARAM_RE.search(value or "")
    if not match:
        return None
    from urllib.parse import unquote

    name = unquote(match.group(1)).strip()
    return name or None


def fetch_rows(
    spreadsheet_id: str | None = None,
    *,
    range_a1: str = "A1:Z1000",
    sheet_name: str | None = None,
    gid: str | None = None,
) -> list[dict[str, str]]:
    """Return the sheet as a list of ``{header: value}`` dictionaries.

    Kept tolerant for the legacy lead-import endpoint: an unreadable sheet
    yields ``[]``. Use :func:`fetch_rows_strict` when the reason matters.
    """
    try:
        return fetch_rows_strict(
            spreadsheet_id, range_a1=range_a1, sheet_name=sheet_name, gid=gid
        )
    except SheetFetchError as exc:
        logger.info("google_sheets_unreadable", error=str(exc))
        return []


def fetch_rows_strict(
    spreadsheet_id: str | None = None,
    *,
    range_a1: str = "A1:Z1000",
    sheet_name: str | None = None,
    gid: str | None = None,
) -> list[dict[str, str]]:
    """Like :func:`fetch_rows`, but raises :class:`SheetFetchError` on failure."""
    sheet_id = extract_spreadsheet_id(spreadsheet_id)
    if not sheet_id:
        raise SheetFetchError("That link does not contain a spreadsheet id.")

    token = _access_token()
    if token:
        return _fetch_via_api(sheet_id, range_a1=range_a1, token=token)
    return _fetch_via_csv(sheet_id, sheet_name=sheet_name, gid=gid)


def _fetch_via_api(sheet_id: str, *, range_a1: str, token: str) -> list[dict[str, str]]:
    url = f"https://sheets.googleapis.com/v4/spreadsheets/{sheet_id}/values/{range_a1}"
    try:
        with httpx.Client(timeout=25.0, follow_redirects=True) as client:
            response = client.get(
                url,
                headers={"Authorization": f"Bearer {token}"},
                params={"majorDimension": "ROWS"},
            )
        if not response.is_success:
            logger.warning(
                "google_sheets_api_error", status=response.status_code, body=response.text[:300]
            )
            raise SheetFetchError(_http_error_message(response.status_code))
        rows = response.json().get("values") or []
    except (httpx.HTTPError, ValueError) as exc:
        logger.warning("google_sheets_api_failed", error=str(exc))
        raise SheetFetchError(f"Google Sheets could not be reached ({exc}).") from exc
    return _rows_to_dicts(rows)


def _fetch_via_csv(
    sheet_id: str, *, sheet_name: str | None, gid: str | None = None
) -> list[dict[str, str]]:
    # A numeric tab id goes through the plain export endpoint; a named tab uses
    # Google's gviz CSV, which is what the legacy import already relied on.
    if gid:
        url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/export"
        params: dict[str, str] = {"format": "csv", "gid": gid}
    else:
        url = f"https://docs.google.com/spreadsheets/d/{sheet_id}/gviz/tq"
        params = {"tqx": "out:csv", "format": "csv"}
        if sheet_name:
            params["sheet"] = sheet_name

    try:
        with httpx.Client(timeout=25.0, follow_redirects=True) as client:
            response = client.get(url, params=params)
        if not response.is_success:
            logger.warning("google_sheets_csv_error", status=response.status_code)
            raise SheetFetchError(_http_error_message(response.status_code))
        if "text/html" in response.headers.get("content-type", "").lower():
            raise SheetFetchError(
                "Google returned a sign-in page. Share the sheet as "
                "'Anyone with the link - Viewer' and try again."
            )
        reader = csv.reader(io.StringIO(response.text))
        rows = [row for row in reader if any(cell.strip() for cell in row)]
    except csv.Error as exc:
        logger.warning("google_sheets_csv_failed", error=str(exc))
        raise SheetFetchError(f"The sheet could not be parsed as CSV ({exc}).") from exc
    except httpx.HTTPError as exc:
        logger.warning("google_sheets_csv_failed", error=str(exc))
        raise SheetFetchError(f"Google Sheets could not be reached ({exc}).") from exc
    return _rows_to_dicts(rows)


def _http_error_message(status: int) -> str:
    if status in (401, 403):
        return (
            "The sheet is not shared publicly. Set link sharing to "
            "'Anyone with the link - Viewer'."
        )
    if status == 404:
        return "No sheet was found at that link. Check the URL and the tab."
    return f"Google Sheets returned HTTP {status}."


def _rows_to_dicts(rows: list[list[str]]) -> list[dict[str, str]]:
    """Map the first row's headers onto every following row."""
    if not rows or len(rows) < 2:
        return []
    headers = [collapse_whitespace(str(cell)).lower() for cell in rows[0]]
    records: list[dict[str, str]] = []
    for row in rows[1:]:
        record: dict[str, str] = {}
        for index, header in enumerate(headers):
            if not header:
                continue
            value = row[index] if index < len(row) else ""
            record[header] = collapse_whitespace(str(value))
        if any(record.values()):
            records.append(record)
    return records


def _pick(record: dict[str, str], keys: tuple[str, ...]) -> str | None:
    for key in keys:
        value = record.get(key)
        if value:
            return value
    # Loose match: any header containing the key
    for header, value in record.items():
        if value and any(key in header for key in keys):
            return value
    return None


def _match_header(headers: list[str], keys: tuple[str, ...]) -> str | None:
    """The sheet header that recognises this field, exact match first."""
    for key in keys:
        if key in headers:
            return key
    for header in headers:
        if any(key in header for key in keys):
            return header
    return None


def detect_mapping(records: list[dict[str, str]]) -> dict[str, str]:
    """Which header feeds which lead field, e.g. ``{"phone": "mobile number"}``.

    The dashboard shows this before importing and lets the operator override it;
    whatever is stored on the source then wins over the heuristics here.
    """
    if not records:
        return {}
    headers = list(records[0].keys())
    mapping: dict[str, str] = {}
    for field, keys in FIELD_KEYS.items():
        header = _match_header(headers, keys)
        if header:
            mapping[field] = header
    return mapping


def _value(
    record: dict[str, str],
    field: str,
    keys: tuple[str, ...],
    mapping: dict[str, str] | None,
) -> str | None:
    """A row's value for a field: an explicit mapping beats the heuristics."""
    header = (mapping or {}).get(field)
    if header:
        return record.get(header) or None
    return _pick(record, keys)


def to_leads(
    records: list[dict[str, str]],
    *,
    mapping: dict[str, str] | None = None,
    default_country: str = "+91",
) -> list[dict[str, Any]]:
    """Normalise arbitrary sheet rows into lead dictionaries.

    Rows without a usable phone number are dropped - they cannot be called.
    Course interest, remarks and the sheet's own row id are kept as canonical
    custom fields, matching the sheet workflows this feature was modelled on.
    """
    leads: list[dict[str, Any]] = []
    skipped = 0

    detected = detect_mapping(records)
    effective = mapping or detected
    # Exclude every header that feeds a known field, whether it came from the
    # saved mapping or automatic detection, so nothing is stored twice.
    consumed = {header for header in {**detected, **effective}.values() if header}

    for record in records:
        phone_raw = _value(record, "phone", PHONE_KEYS, effective)
        if not phone_raw:
            skipped += 1
            continue
        try:
            phone = normalise_phone(phone_raw, default_country=default_country)
        except Exception:  # noqa: BLE001 - a bad row must not abort the import
            skipped += 1
            continue

        custom = {
            header: value
            for header, value in record.items()
            if value
            and header not in {*NAME_KEYS, *PHONE_KEYS, *EMAIL_KEYS, *CITY_KEYS, *COMPANY_KEYS}
            and header not in consumed
        }
        for field, source_key in (
            ("course", COURSE_KEYS),
            ("remarks", REMARK_KEYS),
            ("external_id", ID_KEYS),
        ):
            found = _value(record, field, source_key, effective)
            if found:
                custom[field] = found

        name = _value(record, "name", NAME_KEYS, effective) or f"Lead {phone[-4:]}"
        leads.append(
            {
                "full_name": name[:160],
                "phone": phone,
                "email": _value(record, "email", EMAIL_KEYS, effective),
                "city": (_value(record, "city", CITY_KEYS, effective) or "")[:80] or None,
                "company": (_value(record, "company", COMPANY_KEYS, effective) or "")[:160]
                or None,
                "custom_fields": custom,
            }
        )

    if skipped:
        logger.info("google_sheets_rows_skipped", skipped=skipped, imported=len(leads))
    return leads


def status() -> dict[str, Any]:
    return {
        "configured": configured(),
        "spreadsheet_id": extract_spreadsheet_id(),
        "auth_mode": "access_token" if _access_token() else "public_csv",
    }


def preview(
    spreadsheet_id: str | None, *, sheet_name: str | None = None, gid: str | None = None
) -> dict[str, Any]:
    """Describe a sheet before importing it: headers, sample rows, phone coverage."""
    sheet_id = extract_spreadsheet_id(spreadsheet_id)
    records = fetch_rows_strict(sheet_id, sheet_name=sheet_name, gid=gid)
    headers = list(records[0].keys()) if records else []
    mapping = detect_mapping(records)
    callable_rows = to_leads(records, mapping=mapping or None)
    return {
        "spreadsheet_id": sheet_id,
        "sheet_name": sheet_name,
        "gid": gid,
        "headers": headers,
        "mapping": mapping,
        "sample": records[:5],
        "total_rows": len(records),
        "callable_rows": len(callable_rows),
        "skipped_rows": len(records) - len(callable_rows),
    }
