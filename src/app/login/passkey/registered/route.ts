import { NextRequest } from "next/server";
import { passkeyFlow, settings } from "../flow";
import { cookie, disabled, notice, redirect } from "../responses";

export const dynamic = "force-dynamic";

// Setup can be cancelled. A fresh assertion is required to confirm a passkey.
export async function GET(request: NextRequest) {
  const config = settings(request.headers.get("host"));
  if (!config) return disabled();
  const response = redirect();
  const value = await passkeyFlow(config).seal({ result: "registered" }, "60s");
  response.cookies.set(notice, value, { ...cookie, maxAge: 60 });
  return response;
}
