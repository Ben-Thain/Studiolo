import "server-only";

import { z } from "zod";
import { getSite } from "@/lib/sites/data";
import {
  lastSevenUtcDays,
  sevenDayWindowStartUtc,
} from "@/lib/sites/stats-utc";
import { createClient } from "@/lib/supabase/server";
import type { AgentTool } from "../types";

export const getSiteStatsTool: AgentTool<{ siteId?: string }> = {
  name: "get_site_stats",
  description: "Get a site's visits and enquiry counts for the last 7 days.",
  inputSchema: z.object({ siteId: z.string().uuid().optional() }).strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = args.siteId ?? ctx.siteId;
    if (!siteId) return { ok: false, summary: "Which site?" };
    const site = await getSite(siteId);
    if (site.status !== "live") {
      return {
        ok: true,
        summary: `${site.name} hasn't been published yet.`,
        data: { live: false },
      };
    }
    const supabase = await createClient();
    const sinceDay = lastSevenUtcDays()[0]!.key;
    const windowStart = sevenDayWindowStartUtc();
    const [viewsResult, submissionsResult] = await Promise.all([
      supabase
        .from("page_views_daily")
        .select("day, views")
        .eq("site_id", siteId)
        .gte("day", sinceDay),
      supabase
        .from("submissions")
        .select("id", { count: "exact", head: true })
        .eq("site_id", siteId)
        .gte("created_at", windowStart),
    ]);
    const views = (viewsResult.data ?? []).reduce(
      (sum, row) => sum + row.views,
      0,
    );
    return {
      ok: true,
      summary: `${views} visits, ${submissionsResult.count ?? 0} enquiries`,
      data: {
        visits: views,
        enquiries: submissionsResult.count ?? 0,
        days: viewsResult.data ?? [],
      },
    };
  },
};

export const statsTools = [getSiteStatsTool];
