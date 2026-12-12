import { connection, NextResponse } from "next/server";

import { addSheetSource, listSheetSources, type SheetInput } from "@/lib/api/sheets";
import { failure, LEAD_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

/**
 * The workspace's Google Sheet sources. Contacts flow through the leads
 * pipeline, so this shares the lead service's failure envelope.
 */

export async function GET() {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  try {
    return NextResponse.json(
      { items: await listSheetSources() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error, LEAD_SCOPE);
  }
}

export async function POST(request: Request) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  let body: SheetInput;
  try {
    body = (await request.json()) as SheetInput;
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "The request body was not valid JSON." } },
      { status: 400 },
    );
  }

  if (!body?.sheet_url?.trim()) {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Paste the Google Sheet link." } },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json({ source: await addSheetSource(body) }, { status: 201 });
  } catch (error) {
    return failure(error, LEAD_SCOPE);
  }
}
