import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Template photos are read with fs when a site is created. Vercel only
  // ships files the trace sees, and the path is chosen at runtime.
  outputFileTracingIncludes: {
    "/sites": ["./public/templates/**/*"],
    "/sites/templates/[templateId]": ["./public/templates/**/*"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    // Live-site images use a custom loader to /api/assets (09b-fix1). No /api/assets/**
    // in localPatterns so /_next/image cannot proxy published assets.
  },
};

export default nextConfig;
