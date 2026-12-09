import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Pages read the session and the database on every request: classic dynamic rendering, no Cache Components.
  experimental: {
    // Incident photos are shrunk to ~1600 px in the browser; this leaves room for an unshrunk one.
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default nextConfig;
