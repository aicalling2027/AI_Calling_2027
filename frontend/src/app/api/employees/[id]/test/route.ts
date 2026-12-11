import { connection, NextResponse } from "next/server";

import { testEmployee } from "@/lib/api/employees";
import { failure } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

type RouteContext = { params: Promise<{ id: string }> };

type TurnBody = {
  message?: string;
  audio_base64?: string;
  greeting?: boolean;
};

/**
 * One test-call turn: the customer's line in, the employee's reply out.
 *
 * A turn is opened either as a greeting (the employee speaks first, in
 * English), a recorded customer utterance, or a typed line.
 */
export async function POST(request: Request, { params }: RouteContext) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  const { id } = await params;

  let body: TurnBody | null = null;
  try {
    body = (await request.json()) as TurnBody;
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "The request body was not valid JSON." } },
      { status: 400 },
    );
  }

  const message = (body?.message ?? "").trim().slice(0, 2000);
  const audio = (body?.audio_base64 ?? "").trim();
  if (!message && !audio && !body?.greeting) {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "Say something first." } },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(
      await testEmployee(id, {
        message: message || undefined,
        audioBase64: audio || undefined,
        greeting: body?.greeting ?? false,
      }),
    );
  } catch (error) {
    return failure(error);
  }
}
