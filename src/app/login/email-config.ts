import "server-only";
import { headers } from "next/headers";
import { previewLoginOrigin } from "@/lib/login-preview";

export function emailLoginConfig() {
  if (process.env.TPET_DEPLOY_PREVIEW === "true") {
    const origin = previewLoginOrigin(headers().get("host"));
    return origin
      ? { origin, api: "https://w541w7ky51.execute-api.us-east-1.amazonaws.com/dev" }
      : null;
  }

  const api = process.env.EMAIL_LOGIN_API_URL?.trim();
  const origin = process.env.EMAIL_LOGIN_ORIGIN?.trim();
  if (!api || !origin) return null;

  // A production-mode build reads .env.production unless dev overrides it.
  const publicApi = process.env.NEXT_PUBLIC_API_ENDPOINT;
  const serverApi = process.env.BACKEND_API_ENDPOINT || publicApi;
  const devApi = "https://api.tpet.aws-educate.tw/dev";
  if (serverApi?.trim().replace(/\/+$/, "") !== devApi) return null;
  if (publicApi && publicApi.trim().replace(/\/+$/, "") !== devApi) return null;

  try {
    const site = new URL(origin);
    const endpoint = new URL(api);
    const local = site.hostname === "localhost" && site.protocol === "http:";
    if (!local && process.env.TPET_DEV_SITE !== "true") return null;
    if (origin !== "https://tpet-dev.aws-educate.tw" && !local) return null;
    if (site.origin !== origin || headers().get("host") !== site.host) return null;
    const devGateway = /^https:\/\/[a-z0-9]+\.execute-api\.us-east-1\.amazonaws\.com\/dev\/?$/.test(
      api
    );
    if (
      !devGateway &&
      !(local && endpoint.hostname === "localhost" && endpoint.protocol === "http:")
    )
      return null;
    if (endpoint.search || endpoint.hash || endpoint.username || endpoint.password) return null;

    return { origin, api: api.replace(/\/+$/, "") };
  } catch {
    return null;
  }
}
