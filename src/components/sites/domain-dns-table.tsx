"use client";

import { useState } from "react";
import type { DnsRecordRow } from "@/lib/domains/dns-records";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icons";

export function DomainDnsTable({ records }: { records: DnsRecordRow[] }) {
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
    <table className="mt-6 w-full border-collapse text-left text-sm">
      <thead>
        <tr className="border-b border-line text-xs leading-4 text-ink-2">
          <th className="pb-3 pr-4 font-medium">Type</th>
          <th className="pb-3 pr-4 font-medium">Name</th>
          <th className="pb-3 pr-4 font-medium">Value</th>
          <th className="pb-3 font-medium">
            <span className="sr-only">Copy</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {records.map((row) => {
          const key = `${row.type}-${row.name}-${row.value}`;
          return (
            <tr
              key={key}
              className="border-b border-line last:border-b-0 [&>td]:h-10 [&>td]:align-middle"
            >
              <td className="pr-4 font-medium text-ink">{row.type}</td>
              <td className="pr-4 text-ink">{row.name}</td>
              <td
                className="max-w-[240px] truncate pr-4 text-ink"
                title={row.value}
              >
                {row.value}
              </td>
              <td className="text-right">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2"
                  onClick={() => copyValue(row.value, key)}
                  aria-label={`Copy ${row.type} value`}
                >
                  <Icon name={copied === key ? "check" : "copy"} size={16} />
                </Button>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
