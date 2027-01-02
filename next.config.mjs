// Netlify sets CONTEXT during the build, outside the Functions runtime.
const preview =
  process.env.CONTEXT === "deploy-preview" ||
  process.env.CONTEXT === "branch-deploy" ||
  process.env.VERCEL_ENV === "preview";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  env: {
    TPET_DEPLOY_PREVIEW: String(preview),
    TPET_DEV_SITE: String(
      !preview &&
        process.env.CONTEXT === "production" &&
        process.env.BRANCH === "dev-new" &&
        process.env.URL?.replace(/\/$/, "") === "https://tpet-dev.aws-educate.tw"
    ),
  },
};

export default nextConfig;
