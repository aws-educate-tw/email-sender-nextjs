import { useState } from "react";
import { ArrowRight, Fingerprint } from "lucide-react";
import styles from "./login.module.css";

// Show the future handoff without opening Cognito or simulating its credential prompts.
export default function LoginPreview() {
  const [step, setStep] = useState<"start" | "handoff" | "cancelled" | "success">("start");

  return (
    <>
      <button type="button" className={styles.shared} onClick={() => setStep("handoff")}>
        <Fingerprint size={31} strokeWidth={1.7} aria-hidden />
        <span className="flex-1">
          Continue with TPET
          <span className="mt-0.5 block text-[13px] font-normal text-blue-100">
            Passkey, email code or password
          </span>
        </span>
        <ArrowRight className="hidden min-[380px]:block" size={20} aria-hidden />
      </button>
      {step === "handoff" && (
        <div className="mt-3 rounded-xl bg-slate-50 px-4 pt-3 text-sm">
          <p role="status">TPET and Outline share a sign-in page. Try a sample outcome.</p>
          <button
            type="button"
            className={`${styles.secondary} mt-3`}
            onClick={() => setStep("success")}
          >
            Preview success
          </button>
          <button type="button" className={styles.link} onClick={() => setStep("cancelled")}>
            Cancel shared sign-in
          </button>
        </div>
      )}
      {step === "success" && (
        <p role="status" className="mt-3 text-sm text-emerald-800">
          Preview complete. In this example, verification succeeded. You are still signed out.
        </p>
      )}
      {step === "cancelled" && (
        <p role="status" className="mt-3 text-sm text-amber-900">
          Shared sign-in was cancelled. Try again or use your password below.
        </p>
      )}
      <div className="my-5 flex items-center gap-4 text-sm text-slate-500">
        <span className="h-px flex-1 bg-slate-200" />
        or use your password
        <span className="h-px flex-1 bg-slate-200" />
      </div>
    </>
  );
}
