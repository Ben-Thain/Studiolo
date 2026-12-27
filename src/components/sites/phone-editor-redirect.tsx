"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { usePhoneViewport } from "@/hooks/use-phone-viewport";

/** Sends phone-sized viewports away from the canvas editor to site preview. */
export function PhoneEditorRedirect({ siteId }: { siteId: string }) {
  const phone = usePhoneViewport();
  const router = useRouter();
  useEffect(() => {
    if (!phone) return;
    router.replace(`/sites/${siteId}`);
  }, [phone, router, siteId]);
  return null;
}