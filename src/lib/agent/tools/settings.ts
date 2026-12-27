import "server-only";

import { z } from "zod";
import { getHomeContext } from "@/lib/home/data";
import { getSite } from "@/lib/sites/data";
import { createClient } from "@/lib/supabase/server";
import type { AgentTool } from "../types";

export const getAccountSettingsTool: AgentTool<Record<string, never>> = {
  name: "get_account_settings",
  description: "Get the signed-in user's account name and notification email.",
  inputSchema: z.object({}).strict(),
  safety: "read",
  async execute() {
    const ctx = await getHomeContext();
    return {
      ok: true,
      summary: ctx.profile.display_name,
      data: {
        name: ctx.profile.display_name,
        email: ctx.email,
        notificationEmail: ctx.profile.notification_email,
      },
    };
  },
};

export const getSiteSettingsTool: AgentTool<{ siteId?: string }> = {
  name: "get_site_settings",
  description: "Get a site's name, address, SEO, and password status.",
  inputSchema: z.object({ siteId: z.string().uuid().optional() }).strict(),
  safety: "read",
  async execute(ctx, args) {
    const siteId = args.siteId ?? ctx.siteId;
    if (!siteId) return { ok: false, summary: "Which site?" };
    const site = await getSite(siteId);
    const supabase = await createClient();
    const { data } = await supabase
      .from("sites")
      .select("seo_title, seo_description")
      .eq("id", siteId)
      .maybeSingle();
    return {
      ok: true,
      summary: site.name,
      data: {
        name: site.name,
        slug: site.slug,
        address: site.address,
        status: site.status,
        passwordOn: site.passwordOn,
        seoTitle: data?.seo_title ?? "",
        seoDescription: data?.seo_description ?? "",
      },
    };
  },
};

export const settingsTools = [getAccountSettingsTool, getSiteSettingsTool];
