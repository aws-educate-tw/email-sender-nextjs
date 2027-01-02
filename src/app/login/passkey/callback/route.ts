import { NextRequest } from "next/server";
import { passkeyFlow, settings } from "../flow";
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
    result = completed.result;
  } catch {
    // Never log or display the callback URL, tokens, identity or provider error.
  }
  const response = redirect();
  response.cookies.set(attempt, "", { ...cookie, maxAge: 0 });
  response.cookies.set(notice, await flow.seal({ result }, "60s"), { ...cookie, maxAge: 60 });
  return response;
}
