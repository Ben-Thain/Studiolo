import { getDomainsDryRunLog } from "@/lib/vercel/domains-dry-run";

/** E2e-only log of dry-run Vercel domain calls. */
export async function GET() {
  if (process.env.NODE_ENV === "production" || process.env.E2E_STACK !== "1") {
    return new Response("Not Found", { status: 404 });
  }
  if (process.env.DOMAINS_DRY_RUN !== "1") {
    return Response.json({ log: [] });
  }
  return Response.json({ log: getDomainsDryRunLog() });
}
