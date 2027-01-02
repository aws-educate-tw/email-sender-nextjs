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
