import PasswordLogin from "./password-login";
import { EmailLogin } from "./email-login";
import { emailLoginConfig } from "./email-config";

export default function Page({ searchParams }: { searchParams: { emailLogin?: string } }) {
  if (searchParams.emailLogin === "1" && emailLoginConfig()) {
    return <EmailLogin />;
  }
  return <PasswordLogin />;
}
