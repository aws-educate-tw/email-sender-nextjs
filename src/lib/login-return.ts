export const DEFAULT_LOGIN_RETURN = "/emailService";

const protectedPath =
  /^\/(?:emailService|webhookService|(?:emailHistory|campaignService|webhookRecords)(?:\/[A-Za-z0-9_-]+)?)$/;

export function loginReturnPath(value: unknown): string {
  return typeof value === "string" && value.length <= 256 && protectedPath.test(value)
    ? value
    : DEFAULT_LOGIN_RETURN;
}

export function expiredLoginUrl(pathname: string): string {
  const params = new URLSearchParams({ reason: "session-expired" });
  const returnTo = loginReturnPath(pathname);
  if (returnTo !== DEFAULT_LOGIN_RETURN) params.set("returnTo", returnTo);
  return `/login?${params}`;
}
