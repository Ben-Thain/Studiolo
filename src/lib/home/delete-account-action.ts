"use server";

import { redirect } from "next/navigation";
import { getUser } from "@/lib/auth/session";
import { detachSiteDomain, invalidateSiteCaches } from "@/lib/sites/hooks";
import { removeSiteStorage } from "@/lib/storage/site-assets";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; message: string };

const INLINE_ERROR =
  "Something went wrong. Nothing else was deleted. Try again.";

export async function deleteAccount(): Promise<DeleteAccountResult> {
  const user = await getUser();
  if (!user) redirect("/login?next=%2Faccount");

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (error) {
    console.error("[deleteAccount] admin client", { step: "init", error });
    return { ok: false, message: INLINE_ERROR };
  }

  const { data: sites, error: sitesError } = await admin
    .from("sites")
    .select("id")
    .eq("owner_id", user.id);
  if (sitesError) {
    console.error("[deleteAccount] list sites", {
      step: "listSites",
      userId: user.id,
      error: sitesError,
    });
    return { ok: false, message: INLINE_ERROR };
  }

  for (const site of sites ?? []) {
    try {
      await detachSiteDomain(site.id, { rethrow: true });
      await invalidateSiteCaches(site.id);
    } catch (error) {
      console.error("[deleteAccount] domain/cache", {
        step: "detachOrInvalidate",
        siteId: site.id,
        error,
      });
      return { ok: false, message: INLINE_ERROR };
    }
  }

  for (const site of sites ?? []) {
    try {
      await removeSiteStorage(admin, site.id);
    } catch (error) {
      console.error("[deleteAccount] storage", {
        step: "removeStorage",
        siteId: site.id,
        error,
      });
      return { ok: false, message: INLINE_ERROR };
    }
  }

  const { error: deleteUserError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteUserError) {
    console.error("[deleteAccount] auth", {
      step: "deleteUser",
      userId: user.id,
      error: deleteUserError,
    });
    return { ok: false, message: INLINE_ERROR };
  }

  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch (error) {
    console.error("[deleteAccount] signOut", { step: "signOut", error });
  }

  redirect("/?accountDeleted=1");
}