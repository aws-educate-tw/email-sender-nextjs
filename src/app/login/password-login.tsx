"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, Mail } from "lucide-react";
import { submitLogin, submitChangePassword } from "@/lib/actions";
import { requestLoginSource } from "@/lib/login-preview";
import { showSessionExpiredNotice } from "@/lib/authenticated-fetch";
import PasskeyButtons from "./passkey-buttons";
import { DEFAULT_LOGIN_RETURN } from "@/lib/login-return";
import styles from "./login.module.css";

function PasswordField({ id, label, busy }: { id: string; label: string; busy: boolean }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (busy) setVisible(false);
  }, [busy]);
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <div className="relative">
        <input
          id={id}
          type={visible ? "text" : "password"}
          required
          autoComplete={id === "password" ? "current-password" : "new-password"}
          placeholder={id === "password" ? "Enter your password" : label}
        />
        <button
          type="button"
          className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-lg text-slate-600"
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          onClick={() => setVisible(!visible)}
        >
          {visible ? <EyeOff size={19} /> : <Eye size={19} />}
        </button>
      </div>
    </div>
  );
}

export default function PasswordLogin({
  emailEnabled,
  returnTo,
}: {
  emailEnabled: boolean;
  returnTo: string;
}) {
  const emailUrl =
    returnTo === DEFAULT_LOGIN_RETURN
      ? "/login?emailLogin=1"
      : "/login?emailLogin=1&returnTo=" + encodeURIComponent(returnTo);
  const router = useRouter();
  const [session, setSession] = useState<string | null>(null);
  const [verificationRequired, setVerificationRequired] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const changing = !!session || verificationRequired;

  useEffect(() => {
    window.localStorage.removeItem("access_token");
    window.localStorage.removeItem("token_expiry_time");
    showSessionExpiredNotice();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    const value = (id: string) => (form.elements.namedItem(id) as HTMLInputElement).value;
    const account = value("account");
    setError("");
    if (changing && value("new-password") !== value("confirm-password")) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);
    let navigating = false;
    try {
      if (changing) {
        const newPassword = value("new-password");
        const proof = session ? { session } : { verification_code: value("verification-code") };
        const response = await submitChangePassword(
          JSON.stringify({ account, new_password: newPassword, ...proof })
        );
        if (
          response.message === "Password changed successfully (First Login)" ||
          response.message === "Password reset successfully (Forgot Password)" ||
          response.message === "Password changed successfully"
        ) {
          alert("Password changed successfully. Please sign in again.");
          router.push("/");
          navigating = true;
        } else {
          setError(response.message || "Password change failed.");
        }
        return;
      }
      const response = await submitLogin(
        JSON.stringify({ account, password: value("password") }),
        await requestLoginSource()
      );
      if ("success" in response && response.success) {
        router.push(returnTo);
        router.refresh();
        navigating = true;
      } else if (response.message === "Password reset required for the user") {
        setVerificationRequired(true);
      } else if (
        "challengeName" in response &&
        response.challengeName === "NEW_PASSWORD_REQUIRED"
      ) {
        setSession(response.session);
      } else {
        setError(response.message || "The username or password is incorrect.");
      }
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      if (!navigating) setBusy(false);
    }
  }

  return (
    <>
      <header className="mb-6">
        <h1>{changing ? "Set a new password" : "Welcome back"}</h1>
        <p className="mt-2 text-slate-600">
          {changing ? "Update your password to continue." : "Sign in to your TPET workspace."}
        </p>
      </header>
      {!changing && !busy && <PasskeyButtons returnTo={returnTo} />}
      <form method="post" onSubmit={submit}>
        <fieldset className="space-y-5" disabled={busy}>
          <div>
            <label htmlFor="account">Username</label>
            <input
              id="account"
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              placeholder="Enter your username"
              readOnly={changing}
              required
            />
          </div>
          {changing ? (
            <>
              {verificationRequired && (
                <div>
                  <label htmlFor="verification-code">Verification code</label>
                  <input
                    id="verification-code"
                    autoComplete="one-time-code"
                    inputMode="numeric"
                    required
                  />
                </div>
              )}
              <PasswordField id="new-password" label="New password" busy={busy} />
              <PasswordField id="confirm-password" label="Confirm new password" busy={busy} />
            </>
          ) : (
            <PasswordField id="password" label="Password" busy={busy} />
          )}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" className={styles.primary}>
            {busy ? "Please wait…" : changing ? "Change password" : "Sign in"}
            {!busy && <ArrowRight size={18} aria-hidden />}
          </button>
        </fieldset>
      </form>
      {emailEnabled && !changing && !busy && (
        <div className="mt-3 text-center">
          <a className={styles.link} href={emailUrl}>
            <Mail size={17} aria-hidden /> Use an email code or magic link
          </a>
        </div>
      )}
    </>
  );
}
