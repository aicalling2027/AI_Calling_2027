import { connection, NextResponse } from "next/server";

import { syncAllSheets } from "@/lib/api/sheets";
import { failure, LEAD_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

/** Import every configured sheet at once; one failure does not stop the rest. */
export async function POST() {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  try {
    return NextResponse.json(await syncAllSheets());
  } catch (error) {
    return failure(error, LEAD_SCOPE);
  }
}
