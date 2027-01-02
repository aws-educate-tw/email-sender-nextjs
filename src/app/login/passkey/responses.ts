import { NextResponse } from "next/server";
import { site } from "./flow";

export const attempt = "__Host-tpet-pk-attempt";
export const notice = "__Host-tpet-pk-notice";
export const cookie = { secure: true, httpOnly: true, sameSite: "lax", path: "/" } as const;
export const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
export const disabled = () => new NextResponse(null, { status: 404, headers });
export const redirect = (url: URL | string = site + "/login") =>
  NextResponse.redirect(url, { status: 303, headers });
