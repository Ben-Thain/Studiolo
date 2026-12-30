import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  experimental: {
    optimizePackageImports: [
      "@supabase/supabase-js",
      "@supabase/ssr",
      "lucide-react",
    ],
  },
  async redirects() {
    return [
      {
        source: "/sites/:siteId/settings/client-links",
        destination: "/sites/:siteId/clients",
        permanent: true,
      },
      {
        source: "/sites/:siteId/submissions",
        destination: "/sites/:siteId/clients",
        permanent: false,
      },
      {
        source: "/sites/:siteId/submissions/:submissionId",
        destination: "/sites/:siteId/clients/enquiries/:submissionId",
        permanent: false,
      },
      {
        source: "/sites/:siteId/rooms/:linkId",
        destination: "/sites/:siteId/clients/:linkId",
        permanent: false,
      },
      {
        source: "/sites/:siteId/settings/contact-form",
        destination: "/sites/:siteId/clients/form",
        permanent: false,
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
