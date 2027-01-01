import PasswordLogin from "./password-login";
import { EmailLogin } from "./email-login";
import { emailLoginConfig } from "./email-config";

export default function Page({
  searchParams,
}: {
  searchParams: { emailLogin?: string; step?: string };
}) {
  if (searchParams.emailLogin === "1") {
    if (process.env.VERCEL_ENV === "preview" || process.env.CONTEXT === "deploy-preview") {
      const { step } = searchParams;
      const preview = step === "code" || step === "link" ? step : "email";
      return <EmailLogin key={preview} preview={preview} confirm={preview === "link"} />;
    }
    if (emailLoginConfig()) return <EmailLogin />;
  }
  return <PasswordLogin />;
}
