import { NextResponse } from "next/server";
import { cronAuthorised } from "@/lib/cron/auth";
import { runStorageCleanup } from "@/lib/cron/cleanup-run";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 60;

export async function GET(request: Request) {
  if (!cronAuthorised(request)) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  try {
    const admin = createAdminClient();
    const result = await runStorageCleanup(admin);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error("[cron/cleanup] failed", error);
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}