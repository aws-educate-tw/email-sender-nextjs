import { NextRequest, NextResponse } from "next/server";
import { loginReturnPath } from "@/lib/login-return";
import { passkeyFlow, settings, site } from "./flow";
import { attempt, cookie, disabled, headers, notice, redirect } from "./responses";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const config = settings(request.headers.get("host"));
  if (!config) return disabled();
  const value = request.cookies.get(notice)?.value;
  let result = null;
  if (value) {
    try {
      result = (await passkeyFlow(config).read(value)).result ?? null;
    } catch {
      // An expired display message does not change the user's TPET session.
    }
  }
  const response = NextResponse.json(
    { enabled: true, signIn: config.enableSession === true, result },
    { headers }
  );
  if (value) response.cookies.set(notice, "", { ...cookie, maxAge: 0 });
  return response;
}

export async function POST(request: NextRequest) {
  const config = settings(request.headers.get("host"));
  if (!config || request.headers.get("origin") !== site) return disabled();
  const flow = passkeyFlow(config);
  try {
    const form = await request.formData();
    const intent = form.get("intent");
    if (intent !== "enroll" && intent !== "login") return disabled();
    const { url, value } = await flow.begin(
      intent === "enroll",
      loginReturnPath(form.get("returnTo"))
    );
    const response = redirect(url);
    response.cookies.set(attempt, value, { ...cookie, maxAge: 300 });
    return response;
  } catch {
    const response = redirect();
    response.cookies.set(notice, await flow.seal({ result: "failed" }, "60s"), {
      ...cookie,
      maxAge: 60,
    });
    return response;
  }
}
