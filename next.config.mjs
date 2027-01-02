/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: false,
  env: {
    TPET_DEV_SITE: String(
      process.env.CONTEXT === "production" &&
        process.env.BRANCH === "dev-new" &&
        process.env.URL?.replace(/\/$/, "") === "https://tpet-dev.aws-educate.tw"
    ),
  },
};

export default nextConfig;
