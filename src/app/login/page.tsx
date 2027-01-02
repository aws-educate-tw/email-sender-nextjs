import type { Metadata } from "next";
import { headers } from "next/headers";
import { ArrowRight } from "lucide-react";
import { previewLoginOrigin } from "@/lib/login-preview";
import { DEFAULT_LOGIN_RETURN, loginReturnPath } from "@/lib/login-return";
import { emailLoginConfig } from "./email-config";
import { EmailLogin } from "./email-login";
import LoginShell from "./login-shell";
import PasswordLogin from "./password-login";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign in to TPET | AWS Educate" };
export const dynamic = "force-dynamic";

export default function Page({
  searchParams,
}: {
  searchParams: { emailLogin?: string; returnTo?: string | string[] };
}) {
  const returnTo = loginReturnPath(searchParams.returnTo);
  const emailRequested = searchParams.emailLogin === "1";

  if (process.env.TPET_DEPLOY_PREVIEW === "true" && !previewLoginOrigin(headers().get("host"))) {
    const url = new URL("https://tpet-dev.aws-educate.tw/login");
    if (emailRequested) url.searchParams.set("emailLogin", "1");
    if (returnTo !== DEFAULT_LOGIN_RETURN) url.searchParams.set("returnTo", returnTo);
    return (
      <LoginShell>
        <h1>Welcome back</h1>
        <p className="mb-6 mt-2 text-slate-600">
          Sign in on the TPET dev site. Your session will stay there.
        </p>
        <a href={url.href} className={styles.primary} referrerPolicy="no-referrer">
          Continue to TPET dev <ArrowRight size={19} aria-hidden />
        </a>
      </LoginShell>
    );
  }

  const emailEnabled = Boolean(emailLoginConfig());
  return (
    <LoginShell>
      {emailRequested && emailEnabled ? (
        <EmailLogin returnTo={returnTo} />
      ) : (
        <PasswordLogin emailEnabled={emailEnabled} returnTo={returnTo} />
      )}
    </LoginShell>
  );
}
