// Scope this trial to Netlify deploy preview #138. Those build
// variables are not available in the Next.js serverless runtime.
const trackingTrial =
  process.env.CONTEXT === "deploy-preview" &&
  process.env.SITE_NAME === "tpet-dev-aws-educate" &&
  process.env.REVIEW_ID === "138";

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
