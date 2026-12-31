"use server";

import { cookies, headers } from "next/headers";
import { z } from "zod";
import {
  ACCESS_TOKEN_COOKIE,
  TOKEN_EXPIRY_COOKIE,
  TOKEN_MAX_AGE_SECONDS,
} from "@/lib/auth-cookies";
import { emailLoginConfig } from "./email-config";

const REQUEST_COOKIE = "email_login_request";
const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

async function post(path: "request" | "preview" | "verify", body: Record<string, string>) {
  const config = emailLoginConfig();
  if (!config || headers().get("origin") !== config.origin) return null;

  try {
    const response = await fetch(`${config.api}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: config.origin },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export async function requestEmail(email: string) {
  const parsed = z.string().trim().email().max(254).safeParse(email);
  if (!parsed.success) return false;
  const result = await post("request", { email: parsed.data });
  if (typeof result?.request_id !== "string" || !result.request_id) return false;
  cookies().set(REQUEST_COOKIE, result.request_id, { ...cookieOptions, maxAge: 600 });
  return true;
}

export async function previewLink(token: string) {
  if (typeof token !== "string" || !token || token.length > 512) return null;
  const result = await post("preview", { token });
  return typeof result?.masked_email === "string" ? result.masked_email : null;
}

export async function verifyEmail(proof: { code: string } | { token: string }) {
  let payload: Record<string, string>;
  if ("code" in proof) {
    const requestId = cookies().get(REQUEST_COOKIE)?.value;
    if (!requestId || typeof proof.code !== "string" || !/^\d{8}$/.test(proof.code)) return false;
    payload = { request_id: requestId, code: proof.code };
  } else {
    if (typeof proof.token !== "string" || !proof.token || proof.token.length > 512) return false;
    payload = { token: proof.token };
  }

  const result = await post("verify", payload);
  if (
    typeof result?.access_token !== "string" ||
    !result.access_token ||
    !Number.isSafeInteger(result.expires_in) ||
    result.expires_in <= 0
  )
    return false;

  const maxAge = Math.min(result.expires_in, TOKEN_MAX_AGE_SECONDS);
  const options = { ...cookieOptions, maxAge };
  cookies().set(ACCESS_TOKEN_COOKIE, result.access_token, options);
  cookies().set(TOKEN_EXPIRY_COOKIE, String(Date.now() + maxAge * 1000), options);
  cookies().delete(REQUEST_COOKIE);
  return true;
}
