"use client";

import { Fingerprint } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import styles from "./login.module.css";

const messages = {
  registered: "Back from setup. Choose Test shared sign-in to verify your passkey.",
  passkey: "Passkey verified by Cognito.",
  other: "Cognito verified your account but did not confirm a passkey.",
  failed: "Passkey verification was cancelled or expired. Please try again.",
};

export default function PasskeyButtons() {
  const requested = useRef(false);
  const [result, setResult] = useState<keyof typeof messages | null>();

  useEffect(() => {
    if (window.location.origin !== "https://tpet-dev.aws-educate.tw" || requested.current) return;
    // Read the single-use result once, including when React replays the effect.
    requested.current = true;
    fetch("/login/passkey", { cache: "no-store" })
      .then(response => (response.status === 200 ? response.json() : null))
      .then(data => {
        if (data?.enabled === true) {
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
      className="mt-6 border-t border-slate-200 pt-5 text-center text-sm"
    >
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
      <button type="submit" name="intent" value="login" className={styles.secondary}>
        <Fingerprint size={18} aria-hidden="true" />
        Test shared sign-in
      </button>
      <button type="submit" name="intent" value="enroll" className={styles.link}>
        Set up a passkey
      </button>
      <p className="text-xs text-gray-600">
        This dev test verifies your passkey without signing you in to TPET.
      </p>
    </form>
  );
}
