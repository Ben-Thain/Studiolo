"use client";

import { useState } from "react";
import type { AddressParts } from "@/lib/addresses";
import { RecentlyDeletedLink } from "@/components/home/recently-deleted-link";
import { PageColumn } from "@/components/ui/page-column";
import { SITES_COPY } from "@/lib/sites/copy";
import { isTemplateId, type TemplateId } from "@/templates/index";
import { NewSiteForm } from "./new-site-form";
import { TemplatePicker } from "./template-picker";

export function NewSiteWorkspace({
  parts,
  restorableCount = 0,
  initialTemplate = "still",
  initialName = "",
  focusName = false,
}: {
  parts: AddressParts;
  restorableCount?: number;
  initialTemplate?: string;
  initialName?: string;
  focusName?: boolean;
}) {
  const [templateId, setTemplateId] = useState<TemplateId>(
    isTemplateId(initialTemplate) ? initialTemplate : "still",
  );
  const [name, setName] = useState(initialName);

  return (
    <PageColumn className="flex max-w-[900px] flex-col py-8 min-[900px]:min-h-[calc(100dvh-64px)] min-[900px]:py-10">
      <h1 className="text-2xl leading-8 font-semibold tracking-[-0.015em] text-ink">
        {SITES_COPY.newTitle}
      </h1>
      <div className="mt-8 min-h-0 flex-1">
        <TemplatePicker
          value={templateId}
          onChange={setTemplateId}
          name={name}
          backTo="/sites/new"
          v4
        />
      </div>
      <div className="mt-6 shrink-0 border-t border-black/[0.06] pt-4 min-[900px]:mt-auto">
        <NewSiteForm
          variant="first"
          parts={parts}
          templateId={templateId}
          nameValue={name}
          onNameChange={setName}
          focusName={focusName}
          layout="compact"
        />
      </div>
      {restorableCount > 0 ? (
        <RecentlyDeletedLink count={restorableCount} className="mt-6" />
      ) : null}
    </PageColumn>
  );
}