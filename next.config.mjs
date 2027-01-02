// Scope this trial to the feature branch's Netlify deploy preview. Those build
// variables are not available in the Next.js serverless runtime.
const trackingTrial =
  process.env.CONTEXT === "deploy-preview" &&
  process.env.BRANCH === "feature/SCRUM-145-email-open-tracking";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  env: {
    TPET_TRACKING_TRIAL: String(trackingTrial),
    ...(trackingTrial && {
      NEXT_PUBLIC_EMAIL_OPEN_TRACKING_ENABLED: "true",
      NEXT_PUBLIC_EMAIL_OPEN_TRACKING_PREVIEW: "true",
    }),
  },
};

export default nextConfig;
