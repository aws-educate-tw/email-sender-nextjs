"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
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

export function EmailLogin({
  confirm = false,
  preview,
}: {
  confirm?: boolean;
  preview?: keyof typeof previewSteps;
}) {
  const [email, setEmail] = useState(preview ? "alex@example.com" : "");
  const [sentAt, setSentAt] = useState(0);
  const showCode = preview === "code" || sentAt > 0;
  const [secondsLeft, setSecondsLeft] = useState(preview === "code" ? 600 : 0);
  const [code, setCode] = useState(preview === "code" ? "12345678" : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [maskedEmail, setMaskedEmail] = useState(preview === "link" ? "a***@example.com" : "");
  const linkToken = useRef<string | null>(null);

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
      .then(mask => (mask ? setMaskedEmail(mask) : setError(invalid)))
      .catch(() => setError(unavailable));
  }, [confirm, preview]);

  useEffect(() => {
    if (!sentAt) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((sentAt + 600000 - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (!remaining) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sentAt]);

  async function sendEmail() {
    if (preview) return;
    setError("");
    setBusy(true);
    try {
      if (await requestEmail(email)) {
        setSentAt(Date.now());
        setSecondsLeft(600);
        setCode("");
      } else {
        setError(unavailable);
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
      if (preview === "email") window.location.assign("/login?emailLogin=1&step=code");
      return;
    }
    if (busy) return;
    if (!confirm && !sentAt) return sendEmail();
    if (confirm && !maskedEmail) return;
    setBusy(true);
    setError("");
    try {
      const proof = confirm ? { token: linkToken.current ?? "" } : { code };
      if (await verifyEmail(proof)) {
        window.location.replace("/emailService");
        return;
      }
      setError(confirm ? invalid : "Code invalid or expired. Check your latest email or resend.");
    } catch {
      setError(unavailable);
    }
    setBusy(false);
  }

  const resendIn = secondsLeft - 540;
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
                  Sign in to TPET as <strong>{maskedEmail}</strong> on this browser?
                </>
              ) : error ? null : (
                "Checking your link…"
              )
            ) : showCode ? (
              <>
                If your account is eligible, we sent a code and a link to{" "}
                <strong className="break-all">{email}</strong>. Use either one within 10 minutes.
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
                  autoComplete="one-time-code"
                  pattern="[0-9]{8}"
                  maxLength={8}
                  required
                  autoFocus={!preview}
                  readOnly={!!preview}
                  value={code}
                  disabled={busy || !secondsLeft}
                  onChange={event => setCode(event.target.value)}
                />
              </label>
            ) : (
              <label className="block text-sm font-medium" key="email">
                Email
                <input
                  className={inputClass}
                  type="email"
                  autoComplete="email"
                  placeholder="name@example.com"
                  readOnly={!!preview}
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
          {sentAt > 0 && !secondsLeft && (
            <p role="status" className="text-sm">
              Your code expired. Request a new email.
            </p>
          )}
          {(!confirm || maskedEmail) && (
            <button
              type="submit"
              className={buttonClass}
              disabled={
                busy || (sentAt > 0 && !secondsLeft) || preview === "code" || preview === "link"
              }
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
                  if (preview) return window.location.assign("/login?emailLogin=1");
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
            <a className={linkClass} href="/login?emailLogin=1">
              Request a new email
            </a>
          )}
          <a className={linkClass} href="/login">
            Use password instead
          </a>
        </div>
        {preview && (
          <aside className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-600">
            <p>Preview only · Email delivery and sign-in are off.</p>
            <nav aria-label="Preview screens" className="mt-3 flex gap-1">
              {Object.entries(previewSteps).map(([step, label]) => (
                <a
                  key={step}
                  href={`/login?emailLogin=1&step=${step}`}
                  aria-current={step === preview ? "page" : undefined}
                  className="flex-1 rounded-md py-2 font-medium hover:bg-slate-200 aria-[current=page]:bg-sky-950 aria-[current=page]:text-white"
                >
                  {label}
                </a>
              ))}
            </nav>
          </aside>
        )}
      </div>
    </main>
  );
}
