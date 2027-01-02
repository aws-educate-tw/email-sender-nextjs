"use client";

import { ArrowRight, Fingerprint } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./login.module.css";

const messages = {
  registered: "Back from setup. Sign in again to verify your passkey.",
  passkey: "Passkey verified by Cognito.",
  other: "Cognito verified your account but did not confirm a passkey.",
  failed: "Shared sign-in could not be completed. Try again or use your password.",
};

export default function PasskeyButtons({ returnTo }: { returnTo: string }) {
  const [signIn, setSignIn] = useState(false);
  const requested = useRef(false);
  const [result, setResult] = useState<keyof typeof messages | null>();

  useEffect(() => {
    const origin = process.env.TPET_LOGIN_PREVIEW_ORIGIN || "https://tpet-dev.aws-educate.tw";
    if (window.location.origin !== origin || requested.current) return;
    // Read the single-use result once, including when React replays the effect.
    requested.current = true;
    fetch("/login/passkey", { cache: "no-store" })
      .then(response => (response.status === 200 ? response.json() : null))
      .then(data => {
        if (data?.enabled === true) {
          setSignIn(data.signIn === true);
          setResult(Object.hasOwn(messages, data.result) ? data.result : null);
        }
      })
      .catch(() => {
        // Keep the existing login available if the optional check is offline.
      });
  }, []);

  if (result === undefined) return null;

  return (
    <form
      method="post"
      action="/login/passkey"
      className="mb-5 border-b border-slate-200 pb-3 text-center text-sm"
    >
      <input type="hidden" name="returnTo" value={returnTo} />
      {result && (
        <p
          role="status"
          className={`mb-4 rounded-lg p-3 ${
            result === "failed" ? "bg-red-50 text-red-800" : "bg-sky-50 text-sky-950"
          }`}
        >
          {messages[result]}
        </p>
      )}
      <button
        type="submit"
        name="intent"
        value="login"
        className={signIn ? styles.shared : styles.secondary}
      >
        <Fingerprint size={signIn ? 30 : 18} aria-hidden />
        {signIn ? (
          <>
            <span className="flex-1 text-base">
              Continue with TPET
              <span className="mt-0.5 block text-[13px] font-normal text-blue-100">
                Use a passkey or password
              </span>
            </span>
            <ArrowRight className="hidden min-[380px]:block" size={20} aria-hidden />
          </>
        ) : (
          "Test shared sign-in"
        )}
      </button>
      <button type="submit" name="intent" value="enroll" className={styles.link}>
        Set up a passkey
      </button>
      <p className="text-xs text-gray-600">
        {signIn
          ? "Signing out of TPET also ends this browser’s shared sign-in."
          : "This dev check verifies your passkey without signing you in to TPET."}
      </p>
    </form>
  );
}
