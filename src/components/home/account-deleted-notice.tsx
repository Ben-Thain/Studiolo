"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { ACCOUNT_COPY } from "@/lib/home/copy";

function AccountDeletedNoticeInner() {
  const params = useSearchParams();
  if (params.get("accountDeleted") !== "1") return null;
  return (
    <p
      role="status"
      className="mb-6 max-w-[600px] rounded-pop border border-line bg-bg px-4 py-3 text-sm leading-5 text-ink"
    >
      {ACCOUNT_COPY.accountDeletedNotice}
    </p>
  );
}

export function AccountDeletedNotice() {
  return (
    <Suspense fallback={null}>
      <AccountDeletedNoticeInner />
    </Suspense>
  );
}