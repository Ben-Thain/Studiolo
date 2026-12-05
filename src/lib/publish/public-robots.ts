import type { ResolvedHost } from "@/lib/publish/types";

export function robotsTxt(options: {
  tenant: boolean;
  resolved: ResolvedHost | null;
  sitemapUrl: string | null;
}): string {
  if (!options.tenant) {
    return [
      "User-agent: *",
      "Disallow: /sites",
      "Disallow: /account",
      "Disallow: /plan",
      "Disallow: /api",
      "",
    ].join("\n");
  }
  if (!options.resolved || options.resolved.passwordEnabled) {
    return ["User-agent: *", "Disallow: /", ""].join("\n");
  }
  const lines = ["User-agent: *", "Allow: /"];
  if (options.sitemapUrl) lines.push(`Sitemap: ${options.sitemapUrl}`);
  lines.push("");
  return lines.join("\n");
}

export function sitemapXml(paths: string[], origin: string): string {
  const urls = paths
    .map((path) => {
      const loc = path === "/" ? origin : `${origin}${path}`;
      return `  <url><loc>${loc}</loc></url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
