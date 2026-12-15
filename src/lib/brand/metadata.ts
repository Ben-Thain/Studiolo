import type { Metadata } from "next";

export const appBrandMetadata: Metadata = {
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/favicon.ico", sizes: "48x48" },
    ],
    apple: [{ url: "/brand/apple-touch-icon.png", sizes: "180x180" }],
    other: [
      {
        rel: "mask-icon",
        url: "/brand/safari-pinned-tab.svg",
        color: "#0A0A0A",
      },
    ],
  },
  manifest: "/brand/site.webmanifest",
};

export const appShareMetadata: Metadata = {
  openGraph: {
    images: [
      {
        url: "/brand/og-default.png",
        width: 1200,
        height: 630,
        alt: "Studiolo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/brand/og-default.png"],
  },
};
