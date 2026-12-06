import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.3"],
  cacheComponents: true,
  partialPrefetching: true,
  async headers() {
    // Public asset names are stable across releases. Revalidate after a short fresh window.
    return ["images", "models", "materials"].map(folder => ({
      source: `/${folder}/:path*`,
      headers: [{ key: "Cache-Control", value: "public, max-age=3600, stale-while-revalidate=86400" }],
    }));
  },
};

export default nextConfig;
