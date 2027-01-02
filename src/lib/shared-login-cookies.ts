import "server-only";
import { cookies } from "next/headers";
import { attempt, cookie, notice } from "@/app/login/passkey/responses";

export const SHARED_LOGIN_COOKIE = "__Host-tpet-shared";

export function clearSharedLogin() {
  const jar = cookies();
  for (const name of [SHARED_LOGIN_COOKIE, attempt, notice]) {
    if (jar.has(name)) jar.set(name, "", { ...cookie, maxAge: 0 });
  }
}
