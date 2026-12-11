  import { connection, NextResponse } from "next/server";

import { deleteSheetSource, updateSheetSource, type SheetInput } from "@/lib/api/sheets";
import { failure, LEAD_SCOPE } from "@/lib/api/respond";
import { guardSession } from "@/lib/api/session";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  const { id } = await params;

  let patch: Partial<SheetInput>;
  try {
    patch = (await request.json()) as Partial<SheetInput>;
  } catch {
    return NextResponse.json(
      { error: { code: "invalid_body", message: "The request body was not valid JSON." } },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json({ source: await updateSheetSource(id, patch) });
  } catch (error) {
    return failure(error, LEAD_SCOPE);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  await connection();

  const denied = await guardSession();
  if (denied) return denied;

  const { id } = await params;
  try {
    await deleteSheetSource(id);
    return NextResponse.json({ message: "Sheet removed." });
  } catch (error) {
    return failure(error, LEAD_SCOPE);
  }
}
