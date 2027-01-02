import { NextRequest } from "next/server";
import {
  ACCESS_TOKEN_COOKIE,
  TOKEN_EXPIRY_COOKIE,
  TOKEN_MAX_AGE_SECONDS,
} from "@/lib/auth-cookies";
import { loginReturnPath } from "@/lib/login-return";
import { SHARED_LOGIN_COOKIE } from "@/lib/shared-login-cookies";
import { passkeyFlow, settings, site } from "../flow";
import { attempt, cookie, disabled, notice, redirect } from "../responses";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const config = settings(request.headers.get("host"));
  if (!config) return disabled();
  const flow = passkeyFlow(config);
  let result = "failed";
  try {
    const completed = await flow.finish(
      request.nextUrl.search,
      request.cookies.get(attempt)?.value ?? ""
    );
    if (!completed) return redirect();
    if (completed.setup) {
      const response = redirect(completed.setup);
      response.cookies.set(attempt, "", { ...cookie, maxAge: 0 });
      return response;
    }
    if (completed.session) {
      const { accessToken, expiresAt, returnTo } = completed.session;
      const maxAge = Math.min(TOKEN_MAX_AGE_SECONDS, Math.floor((expiresAt - Date.now()) / 1000));
      if (maxAge <= 0) throw new Error("Expired session");
      const response = redirect(site + loginReturnPath(returnTo));
      const options = { ...cookie, maxAge };
      response.cookies.set(ACCESS_TOKEN_COOKIE, accessToken, options);
      response.cookies.set(TOKEN_EXPIRY_COOKIE, String(Date.now() + maxAge * 1000), options);
      response.cookies.set(SHARED_LOGIN_COOKIE, "1", options);
      response.cookies.set(attempt, "", { ...cookie, maxAge: 0 });
      response.cookies.set(notice, "", { ...cookie, maxAge: 0 });
      return response;
    }
    result = completed.result;
  } catch {
    // Never log or display the callback URL, tokens, identity or provider error.
  }
  const response = redirect();
  response.cookies.set(attempt, "", { ...cookie, maxAge: 0 });
  response.cookies.set(notice, await flow.seal({ result }, "60s"), { ...cookie, maxAge: 60 });
  return response;
}
