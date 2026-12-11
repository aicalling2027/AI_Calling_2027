import { connection, NextResponse } from "next/server";

import { previewSheet } from "@/lib/api/sheets";
import { failure, LEAD_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

/** Read a sheet's headers and a few rows before anything is imported. */
export async function POST(request: Request) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  let body: { sheet_url?: unknown; tab?: unknown; gid?: unknown };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "The request body was not valid JSON." } },
      { status: 400 },
    );
  }

  const sheetUrl = typeof body?.sheet_url === "string" ? body.sheet_url.trim() : "";
  if (!sheetUrl) {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Paste the Google Sheet link." } },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(
      await previewSheet({
        sheet_url: sheetUrl,
        tab: typeof body.tab === "string" ? body.tab.trim() || null : null,
        gid: typeof body.gid === "string" ? body.gid.trim() || null : null,
      }),
    );
  } catch (error) {
    return failure(error, LEAD_SCOPE);
  }
}
