import { connection, NextResponse } from "next/server";

import { disconnectIntegration } from "@/lib/api/integrations";
import { failure, INTEGRATIONS_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  const { id } = await params;
  try {
    return NextResponse.json({ integration: await disconnectIntegration(id) });
  } catch (error) {
    return failure(error, INTEGRATIONS_SCOPE);
  }
}
