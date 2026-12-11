import { connection, NextResponse } from "next/server";

import { syncSheetSource } from "@/lib/api/sheets";
import { failure, LEAD_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

type RouteContext = { params: Promise<{ id: string }> };

/** Import a source now; duplicates are skipped by phone. */
export async function POST(_request: Request, { params }: RouteContext) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  const { id } = await params;
  try {
    return NextResponse.json(await syncSheetSource(id));
  } catch (error) {
    return failure(error, LEAD_SCOPE);
  }
}
