import "server-only";

import { createHash } from "node:crypto";
import { z } from "zod";
import {
  customQuestionsSchema,
  type CustomQuestion,
} from "@/lib/forms/custom-questions";
import { pageHasFormElement } from "@/lib/forms/page-has-form";
import {
  collectPostedAnswers,
  parseAnswersFromPost,
} from "@/lib/forms/parse-answers";
import { readGateCookieFromHeader } from "@/lib/publish/gate-cookie";
import { readGateSecret } from "@/lib/publish/gate-secret";
import { getLiveSiteBySlug } from "@/lib/publish/live-site";
import type { SiteSnapshot } from "@/lib/publish/types";
import { readIpHashSalt } from "@/lib/publish/gate-secret";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendSubmissionOwnerEmail } from "@/lib/email/submission-notification";
import { safeNext } from "@/lib/auth/next";

const TOKEN_RE = /^[a-z2-7]{16}$/;

const bodySchema = z.object({
  siteId: z.uuid(),
  pageId: z.uuid(),
  name: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  message: z.string().trim().min(1).max(5000),
  company: z.string().optional(),
  elapsed: z.coerce.number().optional(),
  link: z.string().optional(),
});

export type SubmitFormInput = z.infer<typeof bodySchema> & {
  answersRaw?: Record<string, string>;
};

function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "0.0.0.0";
}

function formRateBuckets(ip: string, siteId: string, salt: string) {
  const ipBucket = createHash("sha256")
    .update(`form|${ip}|${siteId}|${salt}`)
    .digest("hex");
  return {
    ipBucket,
    dayBucket: `form-day|${siteId}`,
  };
}

function questionsFromSnapshot(snapshot: SiteSnapshot): CustomQuestion[] {
  const raw = snapshot.formSettings?.customQuestions;
  if (!raw) return [];
  const parsed = customQuestionsSchema.safeParse(raw);
  return parsed.success ? parsed.data : [];
}

function fakeSuccess(
  wantsJson: boolean | undefined,
  redirectTo: string | null,
  requestOrigin: string,
): Response {
  if (wantsJson === true) {
    return Response.json({ ok: true });
  }
  const safePath = redirectTo ? safeNext(redirectTo) : null;
  if (safePath) {
    const url = new URL(safePath, requestOrigin);
    url.searchParams.set("sent", "1");
    return Response.redirect(url.toString(), 303);
  }
  return Response.json({ ok: true });
}

async function gateAllows(
  slug: string,
  siteId: string,
  passwordEnabled: boolean,
  gateVersion: number,
  cookieHeader: string | null,
): Promise<boolean> {
  if (!passwordEnabled) return true;
  const secret = readGateSecret();
  if (!secret) return false;
  const raw = readGateCookieFromHeader(cookieHeader, siteId);
  if (!raw) return false;
  const { verifyGateCookieValue } = await import("@/lib/publish/gate-cookie");
  return verifyGateCookieValue(raw, siteId, gateVersion, secret);
}

export async function handleFormSubmit(request: Request): Promise<Response> {
  const requestOrigin = new URL(request.url).origin;
  const contentType = request.headers.get("content-type") ?? "";
  const wantsJson =
    contentType.includes("application/json") ||
    request.headers.get("accept")?.includes("application/json");

  let raw: Record<string, unknown>;
  try {
    if (contentType.includes("application/json")) {
      raw = (await request.json()) as Record<string, unknown>;
    } else {
      const form = await request.formData();
      raw = Object.fromEntries(form.entries()) as Record<string, unknown>;
      for (const [k, v] of form.entries()) {
        if (typeof v === "string") raw[k] = v;
      }
    }
  } catch {
    return Response.json({ error: "invalid" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(raw);
  if (!parsed.success) {
    if (wantsJson) {
      return Response.json({ error: "validation" }, { status: 400 });
    }
    return Response.json({ error: "validation" }, { status: 400 });
  }

  const input = parsed.data;
  const answersPosted = collectPostedAnswers(raw);

  if ((input.company ?? "").trim()) {
    return fakeSuccess(
      wantsJson,
      typeof raw._redirect === "string" ? raw._redirect : null,
      requestOrigin,
    );
  }
  const elapsed = input.elapsed ?? 0;
  if (elapsed > 0 && elapsed < 2000) {
    return fakeSuccess(
      wantsJson,
      typeof raw._redirect === "string" ? raw._redirect : null,
      requestOrigin,
    );
  }

  const admin = createAdminClient();
  const siteRow = await admin
    .from("sites")
    .select("id, slug, owner_id, password_enabled, gate_version")
    .eq("id", input.siteId)
    .is("deleted_at", null)
    .not("live_publish_id", "is", null)
    .maybeSingle();
  if (siteRow.error || !siteRow.data) {
    return fakeSuccess(wantsJson, null, requestOrigin);
  }

  const live = await getLiveSiteBySlug(siteRow.data.slug);
  if (!live || live.siteId !== input.siteId) {
    return fakeSuccess(wantsJson, null, requestOrigin);
  }

  if (!pageHasFormElement(live.snapshot, input.pageId)) {
    return fakeSuccess(wantsJson, null, requestOrigin);
  }

  const gateOk = await gateAllows(
    siteRow.data.slug,
    siteRow.data.id,
    live.passwordEnabled,
    live.gateVersion,
    request.headers.get("cookie"),
  );
  if (!gateOk) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const salt = readIpHashSalt();
  if (!salt) {
    return Response.json({ error: "unavailable" }, { status: 503 });
  }
  const ip = clientIp(request.headers);
  const buckets = formRateBuckets(ip, input.siteId, salt);

  const burst = await admin.rpc("rate_limit_hit", {
    b: buckets.ipBucket,
    window_seconds: 600,
    max: 5,
  });
  const day = await admin.rpc("rate_limit_hit", {
    b: buckets.dayBucket,
    window_seconds: 86_400,
    max: 100,
  });
  if (burst.error || day.error || !burst.data || !day.data) {
    if (wantsJson) {
      return Response.json({ error: "rate_limited" }, { status: 429 });
    }
    return Response.json({ error: "rate_limited" }, { status: 429 });
  }

  const questions = questionsFromSnapshot(live.snapshot);
  const answersResult = parseAnswersFromPost(questions, answersPosted);
  if (!answersResult.ok) {
    return Response.json(
      {
        error: "validation",
        field: answersResult.fieldId,
        message: answersResult.message,
      },
      { status: 400 },
    );
  }

  let clientLinkId: string | null = null;
  let clientLinkLabel: string | null = null;
  const token = input.link?.trim() ?? "";
  if (TOKEN_RE.test(token)) {
    const linkRow = await admin
      .from("client_links")
      .select("id, name")
      .eq("token", token)
      .eq("site_id", input.siteId)
      .eq("active", true)
      .maybeSingle();
    if (linkRow.data) {
      clientLinkId = linkRow.data.id;
      clientLinkLabel = linkRow.data.name;
    }
  }

  const insert = await admin
    .from("submissions")
    .insert({
      site_id: input.siteId,
      page_id: input.pageId,
      name: input.name,
      email: input.email,
      message: input.message,
      answers: answersResult.answers,
      client_link_id: clientLinkId,
      client_link_label: clientLinkLabel,
    })
    .select("id")
    .single();

  if (insert.error || !insert.data) {
    return Response.json({ error: "failed" }, { status: 500 });
  }

  const page = live.snapshot.pages.find((p) => p.id === input.pageId);
  try {
    await sendSubmissionOwnerEmail({
      ownerId: siteRow.data.owner_id,
      siteId: input.siteId,
      siteName: live.snapshot.name,
      submissionId: insert.data.id,
      visitorName: input.name,
      visitorEmail: input.email,
      message: input.message,
      answers: answersResult.answers,
      pageTitle: page?.title ?? "Contact",
      clientLinkLabel,
    });
  } catch (error) {
    console.error("[submit-form] owner notification failed", error);
  }

  return fakeSuccess(
    wantsJson,
    typeof raw._redirect === "string" ? raw._redirect : null,
    requestOrigin,
  );
}
