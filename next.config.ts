import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      {
        source: "/sites/:siteId/settings/client-links",
        destination: "/sites/:siteId/submissions",
        permanent: true,
      },
    ];
  },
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
