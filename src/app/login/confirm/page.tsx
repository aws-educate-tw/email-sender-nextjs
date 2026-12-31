import type { Metadata } from "next";
import { EmailLogin } from "../email-login";

export const metadata: Metadata = {
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function Page() {
  return <EmailLogin confirm />;
}
