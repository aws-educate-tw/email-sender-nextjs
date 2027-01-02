// Netlify sets CONTEXT during the build, outside the Functions runtime.
const preview =
  process.env.CONTEXT === "deploy-preview" ||
  process.env.CONTEXT === "branch-deploy" ||
  process.env.VERCEL_ENV === "preview";

// Only this Netlify PR alias is registered with the dev sign-in services.
const previewOrigin = "https://deploy-preview-139--tpet-dev-aws-educate.netlify.app";
const loginPreview =
  process.env.CONTEXT === "deploy-preview" &&
  process.env.REVIEW_ID === "139" &&
  process.env.HEAD === "feature/SCRUM-808-dev-site-passkey" &&
  process.env.DEPLOY_PRIME_URL === previewOrigin &&
  !process.env.VERCEL &&
  !process.env.VERCEL_ENV;
const devApi = "https://api.tpet.aws-educate.tw/dev";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  env: {
    TPET_DEPLOY_PREVIEW: String(preview),
    TPET_LOGIN_PREVIEW_ORIGIN: loginPreview ? previewOrigin : "",
    ...(loginPreview && {
      BACKEND_API_ENDPOINT: devApi,
      NEXT_PUBLIC_API_ENDPOINT: devApi,
      NEXT_PUBLIC_RSVP_PAGE_URL: "https://tpet-dev.aws-educate.tw/rsvpPage",
    }),
    TPET_DEV_SITE: String(
      !preview &&
        process.env.CONTEXT === "production" &&
        process.env.BRANCH === "dev-new" &&
        process.env.URL?.replace(/\/$/, "") === "https://tpet-dev.aws-educate.tw"
    ),
  },
};

export default nextConfig;
