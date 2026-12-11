import { connection, NextResponse } from "next/server";

import { syncIntegration } from "@/lib/api/integrations";
import { failure, INTEGRATIONS_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

/** Re-check one connection against the provider. */

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  const { id } = await params;
  try {
    return NextResponse.json({ integration: await syncIntegration(id) });
  } catch (error) {
    return failure(error, INTEGRATIONS_SCOPE);
  }
}
