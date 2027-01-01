import PasswordLogin from "./password-login";
import { EmailLogin } from "./email-login";
import { emailLoginConfig } from "./email-config";

export default function Page({
  searchParams,
}: {
  searchParams: { emailLogin?: string; step?: string };
}) {
  const emailRequested = searchParams.emailLogin === "1";
  if (emailRequested && process.env.TPET_DEPLOY_PREVIEW === "true") {
    const { step } = searchParams;
    const preview = step === "code" || step === "link" ? step : "email";
    return <EmailLogin preview={preview} />;
  }
  const emailEnabled = Boolean(emailLoginConfig());
  if (emailRequested && emailEnabled) return <EmailLogin />;
  return <PasswordLogin emailEnabled={emailEnabled} />;
}
