/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  // Netlify provides CONTEXT during the build, not in the Next.js runtime.
  env: {
    TPET_DEPLOY_PREVIEW: String(
      process.env.CONTEXT === "deploy-preview" || process.env.VERCEL_ENV === "preview"
    ),
  },
};

export default nextConfig;
