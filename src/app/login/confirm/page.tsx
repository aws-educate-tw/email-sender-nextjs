import type { Metadata } from "next";
import { emailLoginConfig } from "../email-config";
import { EmailLogin } from "../email-login";
import LoginShell from "../login-shell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Confirm sign-in to TPET | AWS Educate",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <LoginShell>
      <EmailLogin confirm={emailLoginConfig() ? "enabled" : "disabled"} />
    </LoginShell>
  );
}
