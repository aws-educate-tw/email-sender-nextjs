import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { EmailLogin } from "../email-login";

export const metadata: Metadata = {
  referrer: "same-origin",
  robots: { index: false, follow: false },
};

export default function Page() {
  if (process.env.TPET_DEPLOY_PREVIEW === "true") {
    // Replace any incoming fragment before opening the simulated confirmation screen.
    redirect("/login?emailLogin=1&step=link#preview");
  }
  return <EmailLogin confirm />;
}
