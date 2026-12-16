import type { NextConfig } from "next";

/**
 * The whole app is a static export: there is no server. The same `out/` folder is what Vercel serves and what
 * the Android app loads from inside its own package.
 */
const nextConfig: NextConfig = {
  output: "export",
  reactStrictMode: true,
  images: { unoptimized: true },
};

export default nextConfig;
