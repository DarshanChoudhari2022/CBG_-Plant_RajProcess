import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.3"],
  cacheComponents: true,
  partialPrefetching: true,
};

export default nextConfig;
