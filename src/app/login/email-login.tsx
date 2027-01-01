"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { DEFAULT_LOGIN_RETURN } from "@/lib/login-return";
import { previewLink, requestEmail, verifyEmail } from "./email-actions";

const inputClass =
  "mt-2 block w-full rounded-md border px-4 py-2 text-sm outline-sky-800 placeholder:text-gray-500";
const buttonClass =
  "w-full rounded-lg bg-sky-950 px-4 py-2 font-medium text-white transition-colors hover:bg-sky-800 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:bg-gray-400";
const linkClass =
  "text-sm font-medium text-sky-900 underline underline-offset-4 hover:text-sky-700";
const unavailable = "Email sign-in is unavailable. Try again or use your password.";
const invalid = "This link is invalid or expired. Request a new email to try again.";

const previewSteps = { email: "Email", code: "OTP", link: "Magic Link" };
type PreviewStep = keyof typeof previewSteps;

export function EmailLogin({
  confirm: confirmLink = false,
  preview: initialPreview,
  returnTo = DEFAULT_LOGIN_RETURN,
}: {
  confirm?: boolean;
  preview?: PreviewStep;
  returnTo?: string;
}) {
  const [preview, setPreview] = useState(initialPreview);
  const [previewComplete, setPreviewComplete] = useState(false);
  const confirm = confirmLink || preview === "link";
  const [email, setEmail] = useState("");
  const [sentAt, setSentAt] = useState(0);
  const showCode = preview === "code" || sentAt > 0;
  const [secondsLeft, setSecondsLeft] = useState(preview === "code" ? 600 : 0);
  const [resendIn, setResendIn] = useState(preview === "code" ? 60 : 0);
  const [retryAt, setRetryAt] = useState(0);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [linkEmail, setLinkEmail] = useState("");
  const example = /^[^@\s]+@[^@\s]+$/.test(email) ? email : "alex@example.com";
  const maskedEmail = preview ? example.replace(/^(.).*@/, "$1***@") : linkEmail;
  const linkToken = useRef<string | null>(null);

  function showPreview(step: PreviewStep) {
    setPreview(step);
    setPreviewComplete(false);
    setCode("");
    const now = Date.now();
    setSentAt(step === "code" ? now : 0);
    setRetryAt(step === "code" ? now + 60000 : 0);
    setResendIn(step === "code" ? 60 : 0);
    setSecondsLeft(step === "code" ? 600 : 0);
    window.history.replaceState(null, "", `/login?emailLogin=1&step=${step}`);
  }

  useEffect(() => {
    if (preview || !confirm || linkToken.current !== null) return;
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "";
    window.history.replaceState(window.history.state, "", window.location.pathname);
    linkToken.current = token;
    if (!token) {
      setError(invalid);
      return;
    }
    previewLink(token)
      .then(result => {
        if (result.status === "ok") setLinkEmail(result.mask);
        else setError(result.status === "invalid" ? invalid : unavailable);
      })
      .catch(() => setError(unavailable));
  }, [confirm, preview]);

  useEffect(() => {
    if (!sentAt && preview !== "code") return;
    const startedAt = sentAt || Date.now();
    const retry = retryAt || startedAt + 60000;
    const timer = window.setInterval(() => {
      const now = Date.now();
      const remaining = Math.max(0, Math.ceil((startedAt + 600000 - now) / 1000));
      const wait = Math.max(0, Math.ceil((retry - now) / 1000));
      setSecondsLeft(remaining);
      setResendIn(wait);
      if (!remaining && !wait) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sentAt, retryAt, preview]);

  async function sendEmail() {
    if (preview) return showPreview("code");
    setError("");
    setBusy(true);
    try {
      const result = await requestEmail(email, returnTo);
      if (result.status === "ok") {
        const now = Date.now();
        setSentAt(now - (600 - result.expiresIn) * 1000);
        setRetryAt(now + result.retryAfter * 1000);
        setSecondsLeft(result.expiresIn);
        setResendIn(result.retryAfter);
        setCode("");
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
    if (preview) {
      if (preview === "email") return showPreview("code");
      setPreviewComplete(true);
      return;
    }
    if (busy) return;
    if (!confirm && !sentAt) return sendEmail();
    if (confirm && !maskedEmail) return;
    setBusy(true);
    setError("");
    try {
      const proof = confirm ? { token: linkToken.current ?? "" } : { code };
      const result = await verifyEmail(proof);
      if (result.status === "ok") {
        window.location.replace(result.returnTo);
        return;
      }
      setError(
        result.status === "unavailable"
          ? unavailable
          : confirm
            ? invalid
            : "Code invalid or expired. Check your latest email or resend."
      );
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
    <main className="flex min-h-screen items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm space-y-6">
        <header className="text-center">
          <Mail className="mx-auto mb-4 text-sky-900" aria-hidden />
          <h1 className="text-3xl font-bold">
            {confirm ? "Confirm sign-in" : showCode ? "Check your email" : "Sign in by email"}
          </h1>
          <p className="mt-2 text-sm text-gray-600" aria-live="polite">
            {confirm ? (
              maskedEmail ? (
                <>
                  Sign in to TPET as <strong className="break-all">{maskedEmail}</strong> on this
                  browser?
                </>
              ) : error ? null : (
                "Checking your link…"
              )
            ) : preview === "code" ? (
              <>
                Enter any 8 digits to try the preview. No email was sent to{" "}
                <strong className="break-all">{example}</strong>.
              </>
            ) : showCode ? (
              <>
                If your account is eligible, we sent a code and a link to{" "}
                <strong className="break-all">{email}</strong>. Both expire 10 minutes after the
                original request.
              </>
            ) : (
              "Get a one-time code and a sign-in link for your TPET account."
            )}
          </p>
        </header>
        <form onSubmit={submit} className="space-y-4">
          {!confirm &&
            (showCode ? (
              <label className="block text-sm font-medium" key="code">
                8-digit code
                <input
                  className={`${inputClass} text-center text-lg tracking-widest`}
                  type="text"
                  inputMode="numeric"
                  autoComplete={preview ? "off" : "one-time-code"}
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  autoFocus
                  value={code}
                  disabled={busy || !secondsLeft}
                  onChange={event => {
                    setCode(event.target.value);
                    if (preview) setPreviewComplete(false);
                  }}
                />
              </label>
            ) : (
              <label className="block text-sm font-medium" key="email">
                Email
                <input
                  className={inputClass}
                  type="email"
                  autoComplete={preview ? "off" : "email"}
                  placeholder="name@example.com"
                  maxLength={254}
                  required
                  value={email}
                  disabled={busy}
                  onChange={event => setEmail(event.target.value)}
                />
              </label>
            ))}
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          {previewComplete && (
            <p role="status" className="text-center text-sm text-sky-900">
              Preview complete. No sign-in was attempted.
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
              className={buttonClass}
              disabled={busy || (showCode && !secondsLeft)}
            >
              {busy
                ? "Please wait…"
                : confirm
                  ? "Confirm and sign in"
                  : showCode
                    ? "Sign in with code"
                    : "Send sign-in email"}
            </button>
          )}
          {showCode && (
            <div className="flex items-center justify-between gap-3">
              <button
                className={`${linkClass} disabled:text-gray-500 disabled:no-underline`}
                type="button"
                disabled={busy || resendIn > 0}
                onClick={sendEmail}
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend email"}
              </button>
              <button
                className={linkClass}
                type="button"
                disabled={busy}
                onClick={() => {
                  if (preview) return showPreview("email");
                  setSentAt(0);
                  setCode("");
                  setError("");
                }}
              >
                Change email
              </button>
            </div>
          )}
        </form>
        <div className="flex flex-col items-center gap-4">
          {confirm && (
            <a
              className={linkClass}
              href="/login?emailLogin=1"
              onClick={event => {
                if (!preview) return;
                event.preventDefault();
                showPreview("email");
              }}
            >
              Request a new email
            </a>
          )}
          <a className={linkClass} href={passwordUrl}>
            Use password instead
          </a>
        </div>
        {preview && (
          <aside className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-600">
            <p>Preview only · Email delivery and sign-in are off.</p>
            <nav aria-label="Preview screens" className="mt-3 flex gap-1">
              {(Object.keys(previewSteps) as PreviewStep[]).map(step => (
                <button
                  key={step}
                  type="button"
                  onClick={() => step !== preview && showPreview(step)}
                  aria-pressed={step === preview}
                  className="flex-1 rounded-md py-2 font-medium hover:bg-slate-200 aria-pressed:bg-sky-950 aria-pressed:text-white"
                >
                  {previewSteps[step]}
                </button>
              ))}
            </nav>
          </aside>
        )}
      </div>
    </main>
  );
}
