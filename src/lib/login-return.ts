export const DEFAULT_LOGIN_RETURN = "/emailService";

const protectedPath =
  /^\/(?:emailService|webhookService|(?:emailHistory|campaignService|webhookRecords)(?:\/[A-Za-z0-9_-]+)?)$/;

export function loginReturnPath(value: unknown): string {
  return typeof value === "string" && value.length <= 256 && protectedPath.test(value)
    ? value
    : DEFAULT_LOGIN_RETURN;
}
