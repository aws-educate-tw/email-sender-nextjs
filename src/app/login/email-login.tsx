"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Mail } from "lucide-react";
import { DEFAULT_LOGIN_RETURN } from "@/lib/login-return";
import { requestLoginSource } from "@/lib/login-preview";
import { previewLink, requestEmail, verifyEmail } from "./email-actions";
import styles from "./login.module.css";

const unavailable = "Email sign-in is unavailable. Try again or use your password.";
const invalid = "This link is invalid or expired. Request a new email to try again.";

export function EmailLogin({
  confirm,
  returnTo = DEFAULT_LOGIN_RETURN,
}: {
  confirm?: "enabled" | "disabled";
  returnTo?: string;
}) {
  const [email, setEmail] = useState("");
  const [expiresAt, setExpiresAt] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const [retryAt, setRetryAt] = useState(0);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(confirm === "disabled" ? unavailable : "");
  const [maskedEmail, setMaskedEmail] = useState("");
  const linkToken = useRef<string | null>(null);
  const showCode = expiresAt > 0;

  useEffect(() => {
    if (!confirm || linkToken.current !== null) return;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    window.history.replaceState(window.history.state, "", window.location.pathname);
    if (confirm === "disabled") return;
    linkToken.current = token;
    if (!token) {
      setError(invalid);
      return;
    }
    // Resolve the masked destination only. Redemption requires explicit confirmation.
    requestLoginSource()
      .then(source => previewLink(token, source))
      .then(result => {
        if (result.status === "ok") setMaskedEmail(result.mask);
        else if (result.status === "limited")
          setError(`${result.message} Reopen your email link to retry.`);
        else setError(result.status === "invalid" ? invalid : unavailable);
      })
      .catch(() => setError(unavailable));
  }, [confirm]);

  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((expiresAt - now) / 1000));
      const wait = Math.max(0, Math.ceil((retryAt - now) / 1000));
      setSecondsLeft(remaining);
      setResendIn(wait);
      if (!remaining && !wait) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt, retryAt]);

  async function sendEmail() {
    setError("");
    setBusy(true);
    try {
      const result = await requestEmail(email, returnTo, await requestLoginSource());
      if (result.status === "ok") {
        const now = Date.now();
        setExpiresAt(now + result.expiresIn * 1000);
        setRetryAt(now + result.retryAfter * 1000);
        setSecondsLeft(result.expiresIn);
        setResendIn(result.retryAfter);
        setCode("");
      } else if (result.status === "limited") {
        setError(result.message);
      } else if (result.status === "wait") {
        setError(`Please wait ${result.retryAfter} seconds before requesting another email.`);
      } else {
        setError(result.status === "invalid" ? "Enter a valid email address." : unavailable);
      }
    } catch {
      setError(unavailable);
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || (confirm && !maskedEmail) || (showCode && !secondsLeft)) return;
    if (!confirm && !showCode) return sendEmail();
    setBusy(true);
    setError("");
    try {
      const proof = confirm ? { token: linkToken.current ?? "" } : { code };
      const result = await verifyEmail(proof, await requestLoginSource());
      if (result.status === "ok") {
        window.location.replace(result.returnTo);
        return;
      }
      if (result.status === "limited") setError(result.message);
      else if (result.status === "unavailable") setError(unavailable);
      else
        setError(confirm ? invalid : "Code invalid or expired. Check your latest email or resend.");
    } catch {
      setError(unavailable);
    }
    setBusy(false);
  }

  const passwordUrl =
    returnTo === DEFAULT_LOGIN_RETURN
      ? "/login"
      : `/login?returnTo=${encodeURIComponent(returnTo)}`;

  return (
    <>
      <header className="mb-6">
        <h1>{confirm ? "Confirm sign-in" : showCode ? "Check your email" : "Sign in by email"}</h1>
        <p className="mt-2 text-slate-600" aria-live="polite">
          {confirm ? (
            maskedEmail ? (
              <>
                Sign in to TPET as <strong className="break-all">{maskedEmail}</strong> on this
                browser?
              </>
            ) : error ? null : (
              "Checking your link…"
            )
          ) : showCode ? (
            <>
              If your account is eligible, we sent a code and a link to{" "}
              <strong className="break-all">{email}</strong>. Both expire 10 minutes after the
              original request.
            </>
          ) : (
            "Get an 8-digit code and a magic link for your TPET account."
          )}
        </p>
      </header>
      <form method="post" onSubmit={submit} className="space-y-5">
        {!confirm &&
          (showCode ? (
            <div key="code">
              <label htmlFor="email-code">8-digit code</label>
              <input
                id="email-code"
                className="tracking-[0.25em]"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{8}"
                maxLength={8}
                required
                autoFocus
                value={code}
                disabled={busy || !secondsLeft}
                onChange={event => setCode(event.target.value)}
              />
            </div>
          ) : (
            <div key="email">
              <label htmlFor="email">Email address</label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="name@example.com"
                maxLength={254}
                required
                value={email}
                disabled={busy}
                onChange={event => setEmail(event.target.value)}
              />
            </div>
          ))}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
        {showCode && !secondsLeft && (
          <p role="status" className="text-sm">
            Your code expired. Request a new email.
          </p>
        )}
        {(!confirm || maskedEmail) && (
          <button
            type="submit"
            className={styles.primary}
            disabled={busy || (showCode && !secondsLeft)}
          >
            {busy
              ? "Please wait…"
              : confirm
                ? "Confirm and sign in"
                : showCode
                  ? "Sign in with code"
                  : "Send sign-in email"}
            {!busy &&
              (confirm || showCode ? (
                <ArrowRight size={18} aria-hidden />
              ) : (
                <Mail size={18} aria-hidden />
              ))}
          </button>
        )}
        {showCode && (
          <div className="flex items-center justify-between gap-3">
            <button
              className={styles.link}
              type="button"
              disabled={busy || resendIn > 0}
              onClick={sendEmail}
            >
              {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend email"}
            </button>
            <button
              className={styles.link}
              type="button"
              disabled={busy}
              onClick={() => {
                setExpiresAt(0);
                setCode("");
                setError("");
              }}
            >
              Change email
            </button>
          </div>
        )}
      </form>
      <div className="mt-3 flex flex-col items-center">
        {confirm === "enabled" && (
          <a className={styles.link} href="/login?emailLogin=1">
            Request a new email
          </a>
        )}
        <a className={styles.link} href={passwordUrl}>
          <ArrowLeft size={16} aria-hidden /> Use password instead
        </a>
      </div>
    </>
  );
}
