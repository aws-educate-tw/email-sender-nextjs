export const PREVIEW_EMAIL_API = "https://w541w7ky51.execute-api.us-east-1.amazonaws.com/dev";

// A Netlify build can also be served from its unique deploy permalink.
export function previewLoginOrigin(host: string | null) {
  const origin = process.env.TPET_LOGIN_PREVIEW_ORIGIN;
  return process.env.TPET_DEPLOY_PREVIEW === "true" && host && origin === `https://${host}`
    ? origin
    : null;
}

export function allowLoginAction(headers: Pick<Headers, "get">) {
  if (process.env.TPET_DEPLOY_PREVIEW !== "true") return true;
  const origin = previewLoginOrigin(headers.get("host"));
  return !!origin && headers.get("origin") === origin;
}

function validSource(value: unknown): value is string {
  return typeof value === "string" && /^[0-9]{10}\.[a-f0-9]{32}\.[a-f0-9]{64}$/.test(value);
}

// Let the gateway observe the browser's connection without forwarding sign-in data.
export async function requestLoginSource() {
  if (
    typeof window === "undefined" ||
    previewLoginOrigin(window.location.host) !== window.location.origin
  )
    return;
  try {
    const response = await fetch(`${PREVIEW_EMAIL_API}/source`, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) return;
    const source = (await response.json())?.source;
    if (validSource(source)) return source;
  } catch {
    // Without a receipt the backend still limits the connecting peer.
  }
}

export function loginSourceHeaders(
  headers: Pick<Headers, "get">,
  source?: string
): Record<string, string> {
  const origin = previewLoginOrigin(headers.get("host"));
  // Lambda verifies the signature and age. Never forward arbitrary request headers.
  return origin && headers.get("origin") === origin && validSource(source)
    ? { "X-TPET-Source": source }
    : {};
}

export function loginRetryMessage(response: Response) {
  if (response.status !== 429 || !process.env.TPET_LOGIN_PREVIEW_ORIGIN) return;
  const delay = Number(response.headers.get("Retry-After"));
  const seconds = Number.isInteger(delay) && delay >= 1 && delay <= 60 ? delay : 60;
  return `Too many sign-in attempts. Try again in ${seconds} ${seconds === 1 ? "second" : "seconds"}.`;
}
