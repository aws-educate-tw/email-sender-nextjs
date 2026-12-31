import "server-only";
import { headers } from "next/headers";

export function emailLoginConfig() {
  const api = process.env.EMAIL_LOGIN_API_URL?.trim();
  const origin = process.env.EMAIL_LOGIN_ORIGIN?.trim();
  if (!api || !origin) return null;

  try {
    const site = new URL(origin);
    const endpoint = new URL(api);
    const local = site.hostname === "localhost" && site.protocol === "http:";
    if (origin !== "https://tpet-dev.aws-educate.tw" && !local) return null;
    if (site.origin !== origin || headers().get("host") !== site.host) return null;
    if (
      endpoint.protocol !== "https:" &&
      !(local && endpoint.hostname === "localhost" && endpoint.protocol === "http:")
    )
      return null;
    if (endpoint.search || endpoint.hash || endpoint.username || endpoint.password) return null;

    return { origin, api: api.replace(/\/+$/, "") };
  } catch {
    return null;
  }
}
