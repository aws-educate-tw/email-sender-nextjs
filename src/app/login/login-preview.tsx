"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Fingerprint, KeyRound, Link2, Mail } from "lucide-react";
import PasswordLogin from "./password-login";
import styles from "./login.module.css";

const steps = {
  email: ["Welcome back", "Sign in to your TPET workspace."],
  password: ["Welcome back", "Use sample details to preview password sign-in."],
  shared: [
    "TPET sign-in",
    "On the shared sign-in page you can choose a passkey, email code or password.",
  ],
  code: ["Check your email", "Try any 8 digits or open the sample magic link below."],
  link: ["Confirm sign-in", "Only continue if you requested this magic link."],
  done: ["Preview complete", "Nothing was sent. You can try another sign-in method."],
};

// The preview is local only. The email client and link redemption live in SCRUM-800.
export default function LoginPreview({ initial }: { initial: "email" | "code" | "link" }) {
  const [step, setStep] = useState<keyof typeof steps>(initial);
  const [email, setEmail] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (!first.current) heading.current?.focus();
    first.current = false;
  }, [step]);

  const finish = () => setStep("done");

  return (
    <>
      <header className="mb-7">
        <h1 tabIndex={-1} ref={heading} className="outline-none">
          {steps[step][0]}
        </h1>
        <p className="mt-2 text-slate-600">{steps[step][1]}</p>
      </header>
      {step === "email" && (
        <>
          <button type="button" className={styles.shared} onClick={() => setStep("shared")}>
            <Fingerprint size={31} strokeWidth={1.7} aria-hidden />
            <span className="flex-1">
              Continue with TPET
              <span className="mt-0.5 block text-[13px] font-normal text-blue-100">
                Passkey, email code or password
              </span>
            </span>
            <ArrowRight className="hidden min-[380px]:block" size={20} aria-hidden />
          </button>
          <div className="my-5 flex items-center gap-4 text-sm text-slate-500">
            <span className="h-px flex-1 bg-slate-200" />
            or
            <span className="h-px flex-1 bg-slate-200" />
          </div>
          <form
            method="post"
            onSubmit={event => {
              event.preventDefault();
              setStep("code");
            }}
          >
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="off"
              placeholder="you@example.com"
              required
              value={email}
              onChange={event => setEmail(event.target.value)}
              aria-describedby="email-help"
            />
            <p id="email-help" className="mb-4 mt-2 text-sm text-slate-600">
              Get a magic link and an 8-digit code.
            </p>
            <button type="submit" className={styles.secondary}>
              <Mail size={18} aria-hidden /> Send sign-in email
            </button>
          </form>
          <div className="mt-3 text-center">
            <button type="button" className={styles.link} onClick={() => setStep("password")}>
              <KeyRound size={16} aria-hidden /> Use a password instead
            </button>
          </div>
        </>
      )}
      {step === "password" && <PasswordLogin onPreview={finish} />}
      {step === "shared" && (
        <button type="button" className={styles.primary} onClick={finish}>
          <Fingerprint size={21} aria-hidden /> Preview passkey sign-in
        </button>
      )}
      {step === "code" && (
        <form
          method="post"
          onSubmit={event => {
            event.preventDefault();
            finish();
          }}
        >
          <label htmlFor="code">8-digit code</label>
          <input
            id="code"
            inputMode="numeric"
            autoComplete="off"
            className="tracking-[0.3em]"
            pattern="[0-9]{8}"
            maxLength={8}
            placeholder="00000000"
            required
          />
          <button type="submit" className={`${styles.primary} mt-4`}>
            Verify code
          </button>
          <button
            type="button"
            className={`${styles.secondary} mt-3`}
            onClick={() => setStep("link")}
          >
            <Link2 size={18} aria-hidden /> Open sample magic link
          </button>
        </form>
      )}
      {step === "link" && (
        <>
          <p className="mb-5 break-all font-medium">{email || "alex@example.com"}</p>
          <button type="button" className={styles.primary} onClick={finish}>
            Confirm sign-in
          </button>
        </>
      )}
      {step !== "email" && (
        <button type="button" className={`${styles.link} mt-3`} onClick={() => setStep("email")}>
          <ArrowLeft size={16} aria-hidden /> Back to sign-in
        </button>
      )}
    </>
  );
}
