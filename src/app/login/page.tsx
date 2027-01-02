import type { Metadata } from "next";
import Link from "next/link";
import { MapPin } from "lucide-react";
import PasswordLogin from "./password-login";
import styles from "./login.module.css";

export const metadata: Metadata = { title: "Sign in to TPET | AWS Educate" };

export default function Page() {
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
          <PasswordLogin />
        </div>
      </section>
    </main>
  );
}
