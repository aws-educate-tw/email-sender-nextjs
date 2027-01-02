"use client";

import { Fingerprint } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const messages = {
  registered: "Back from setup. Select Try passkey to verify it.",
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
      className="w-full max-w-80 border-t border-gray-200 pt-5 text-center text-sm"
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
      <button
        type="submit"
        name="intent"
        value="login"
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-sky-900 font-medium text-sky-950 hover:bg-sky-50"
      >
        <Fingerprint size={18} aria-hidden="true" />
        Try passkey
      </button>
      <button
        type="submit"
        name="intent"
        value="enroll"
        className="min-h-11 font-medium text-sky-900 underline underline-offset-4 hover:text-sky-700"
      >
        Set up a passkey
      </button>
      <p className="text-xs text-gray-600">
        This dev test verifies your passkey without signing you in to TPET.
      </p>
    </form>
  );
}
