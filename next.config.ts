import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Template photos are read with fs when a site is created. Vercel only
  // ships files the trace sees, and the path is chosen at runtime.
  outputFileTracingIncludes: {
    "/sites": ["./public/templates/**/*"],
    "/sites/templates/[templateId]": ["./public/templates/**/*"],
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
