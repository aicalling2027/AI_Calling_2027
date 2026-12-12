import { NextResponse } from "next/server";

import { ApiError } from "@/lib/api/aotms";
import { apiBaseLabel } from "@/lib/api/base-url";

/**
 * Turn a failed backend call into a response for the browser.
 *
 * A rejected service credential or an unreachable API is our problem, not the
 * visitor's session, so those surface as 502 instead of a misleading 401.
 */
export type FailureScope = {
  /** Log tag, e.g. `leads` reads as `[api/leads]`. */
  tag: string;
  code: string;
  message: string;
};

const EMPLOYEE_SCOPE: FailureScope = {
  tag: "employees",
  code: "employees_unavailable",
  message: "The employee service is unavailable. Try again in a moment.",
};

export const LEAD_SCOPE: FailureScope = {
  tag: "leads",
  code: "leads_unavailable",
  message: "The lead service is unavailable. Try again in a moment.",
};

export const NUMBERS_SCOPE: FailureScope = {
  tag: "phone-numbers",
  code: "phone_numbers_unavailable",
  message: "The phone number service is unavailable. Try again in a moment.",
};

export const INTEGRATIONS_SCOPE: FailureScope = {
  tag: "integrations",
  code: "integrations_unavailable",
  message: "The integrations service is unavailable. Try again in a moment.",
};

export function failure(error: unknown, scope: FailureScope = EMPLOYEE_SCOPE): NextResponse {
  if (error instanceof ApiError) {
    const upstreamAuth = error.status === 401 || error.status === 403;
    const status = upstreamAuth || error.status >= 500 ? 502 : error.status;
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          // Present only when the backend explains itself further, such as the
          // campaigns that still hold a number.
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status },
    );
  }

  // Not an ApiError: the request never produced a response, so name the origin
  // and the failure instead of leaving a bare "unavailable" in the logs.
  const detail = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  console.error(`[api/${scope.tag}] ${apiBaseLabel()} unreachable (${detail})`);
  return NextResponse.json(
    { error: { code: scope.code, message: scope.message } },
    { status: 500 },
  );
}
