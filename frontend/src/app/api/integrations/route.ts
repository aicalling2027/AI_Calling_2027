import { connection, NextResponse } from "next/server";

import { connectIntegration, listIntegrations } from "@/lib/api/integrations";
import { failure, INTEGRATIONS_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

/** The workspace's third-party connections (lead sources and calling tools). */

export async function GET() {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  try {
    return NextResponse.json(
      { items: await listIntegrations() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return failure(error, INTEGRATIONS_SCOPE);
  }
}

export async function POST(request: Request) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  let body: { provider?: string; name?: string };
  try {
    body = (await request.json()) as { provider?: string; name?: string };
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "The request body was not valid JSON." } },
      { status: 400 },
    );
  }

  const provider = body?.provider?.trim();
  if (!provider) {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Name the integration to connect." } },
      { status: 400 },
    );
  }

  try {
    const integration = await connectIntegration(provider, body.name?.trim() || undefined);
    return NextResponse.json({ integration }, { status: 201 });
  } catch (error) {
    return failure(error, INTEGRATIONS_SCOPE);
  }
}
