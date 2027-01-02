import type { Metadata } from "next";
import Link from "next/link";
import { FlaskConical, MapPin } from "lucide-react";
import PasswordLogin from "./password-login";
import LoginPreview from "./login-preview";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign in to TPET | AWS Educate" };

export default function Page({
  searchParams,
}: {
  searchParams: { emailLogin?: string; step?: string };
}) {
  const preview = process.env.TPET_DEPLOY_PREVIEW === "true";
  const step = searchParams.emailLogin === "1" ? searchParams.step : undefined;

  return (
    <main className={styles.page}>
      <div className={styles.scene}>
        <Link href="/" className="inline-flex items-center gap-3" aria-label="TPET home">
          <svg viewBox="0 0 40 40" width="36" height="36" aria-hidden="true">
            <path fill="#ffbd63" d="M1 16 39 3 26 37l-10-11-7 6 1-10z" />
            <path fill="#fd8045" d="m9 32 1-10L39 3 16 26z" />
            <path fill="#fff1d8" d="M1 16 39 3 10 22z" />
          </svg>
          <span className="text-3xl font-bold tracking-tight">TPET</span>
          <span className="hidden border-l border-white/40 pl-3 text-sm font-medium sm:block">
            AWS Educate
          </span>
        </Link>
        <span className="hidden items-center gap-2 text-sm text-white/80 lg:flex">
          <MapPin size={15} aria-hidden /> Taipei, Taiwan
        </span>
      </div>
      <section aria-label="TPET sign-in" className={styles.panel}>
        <div className="w-full max-w-[400px]">
          {preview ? (
            <>
              <LoginPreview initial={step === "code" || step === "link" ? step : "email"} />
              <p className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-slate-600">
                <FlaskConical size={15} aria-hidden />
                Preview only · No sign-in or email delivery
              </p>
            </>
          ) : (
            <PasswordLogin />
          )}
        </div>
      </section>
    </main>
  );
}
