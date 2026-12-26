"use client";

import { useState } from "react";
import type { DnsRecordRow } from "@/lib/domains/dns-records";
import { IconButton } from "@/components/ui/icon-button";
import { Icon } from "@/components/ui/icons";

export function DomainDnsCards({ records }: { records: DnsRecordRow[] }) {
  const [copied, setCopied] = useState<string | null>(null);

  async function copyValue(value: string, key: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied("error");
    }
  }

  return (
    <ul className="mt-6 space-y-3 min-[900px]:hidden">
      {records.map((row) => {
        const key = `${row.type}-${row.name}-${row.value}`;
        return (
          <li
            key={key}
            className="rounded-lg border border-line px-4 py-3"
          >
            <p className="text-[13px] leading-5 text-ink-2">
              {row.type} · {row.name}
            </p>
            <div className="mt-2 flex items-start gap-2">
              <p className="min-w-0 flex-1 break-all font-mono text-[15px] leading-[22px] tabular-nums text-ink">
                {row.value}
              </p>
              <IconButton
                label={`Copy ${row.type} value`}
                size="touch"
                type="button"
                onClick={() => void copyValue(row.value, key)}
              >
                <Icon name={copied === key ? "check" : "copy"} size={16} />
              </IconButton>
            </div>
          </li>
        );
      })}
    </ul>
  );
}