"use server";

import { cookies, headers } from "next/headers";
import { z } from "zod";
import { loginReturnPath } from "@/lib/login-return";
import { loginRetryMessage, loginSourceHeaders } from "@/lib/login-preview";
import { clearSharedLogin } from "@/lib/shared-login-cookies";
import {
  ACCESS_TOKEN_COOKIE,
  TOKEN_EXPIRY_COOKIE,
  TOKEN_MAX_AGE_SECONDS,
} from "@/lib/auth-cookies";
import { emailLoginConfig } from "./email-config";

const REQUEST_COOKIE = "email_login_request";
const unavailable = { status: "unavailable" } as const;
const invalid = { status: "invalid" } as const;
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

async function post(
  path: "request" | "preview" | "verify",
  body: Record<string, string>,
  source?: string
) {
  const config = emailLoginConfig();
  if (!config || headers().get("origin") !== config.origin) return unavailable;

  try {
    const response = await fetch(`${config.api}/${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: config.origin,
        ...loginSourceHeaders(headers(), source),
      },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(28000),
    });
    const retry = loginRetryMessage(response);
    if (retry) return { status: "limited", message: retry } as const;
    if (response.status === 400) return invalid;
    if (!response.ok) return unavailable;
    return { status: "ok", data: await response.json() } as const;
  } catch {
    return unavailable;
  }
}

export async function requestEmail(email: string, returnTo: string, source?: string) {
  const parsed = z.string().trim().email().max(254).safeParse(email);
  if (!parsed.success) return invalid;
  const previous = cookies().get(REQUEST_COOKIE)?.value;
  const result = await post(
    "request",
    {
      email: parsed.data,
      return_path: loginReturnPath(returnTo),
      ...(previous && { previous_request_id: previous }),
    },
    source
  );
  if (result.status !== "ok") return result;
  const data = result.data;
  const retryAfter = data?.retry_after ?? 60;
  if (!Number.isSafeInteger(retryAfter) || retryAfter < 1 || retryAfter > 3600) return unavailable;
  if (!data?.request_id && data?.retry_after) return { status: "wait", retryAfter } as const;
  const expiresIn = data?.expires_in ?? 600;
  if (
    typeof data?.request_id !== "string" ||
    !data.request_id ||
    !Number.isSafeInteger(expiresIn) ||
    expiresIn < 1 ||
    expiresIn > 600
  )
    return unavailable;
  // Resuming a previous email must not extend its lifetime or overwrite a newer cookie.
  if (data.request_id !== previous) {
    cookies().set(REQUEST_COOKIE, data.request_id, { ...cookieOptions, maxAge: expiresIn });
  }
  return { status: "ok", expiresIn, retryAfter } as const;
}

export async function previewLink(token: string, source?: string) {
  if (typeof token !== "string" || !token || token.length > 512) return invalid;
  const result = await post("preview", { token }, source);
  if (result.status !== "ok") return result;
  const mask = result.data?.masked_email;
  return typeof mask === "string" && mask ? ({ status: "ok", mask } as const) : unavailable;
}

export async function verifyEmail(proof: { code: string } | { token: string }, source?: string) {
  let payload: Record<string, string>;
  if ("code" in proof) {
    const requestId = cookies().get(REQUEST_COOKIE)?.value;
    if (!requestId || typeof proof.code !== "string" || !/^\d{8}$/.test(proof.code)) return invalid;
    payload = { request_id: requestId, code: proof.code };
  } else {
    if (typeof proof.token !== "string" || !proof.token || proof.token.length > 512) return invalid;
    payload = { token: proof.token };
  }

  const response = await post("verify", payload, source);
  if (response.status !== "ok") return response;
  const result = response.data;
  if (
    typeof result?.access_token !== "string" ||
    !result.access_token ||
    !Number.isSafeInteger(result.expires_in) ||
    result.expires_in <= 0
  )
    return unavailable;

  const maxAge = Math.min(result.expires_in, TOKEN_MAX_AGE_SECONDS);
  const options = { ...cookieOptions, maxAge };
  clearSharedLogin();
  cookies().set(ACCESS_TOKEN_COOKIE, result.access_token, options);
  cookies().set(TOKEN_EXPIRY_COOKIE, String(Date.now() + maxAge * 1000), options);
  cookies().delete(REQUEST_COOKIE);
  return { status: "ok", returnTo: loginReturnPath(result.return_path) } as const;
}
