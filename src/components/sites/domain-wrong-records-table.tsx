import type { WrongRecordRow } from "@/lib/domains/check-shared";
import { AREA_COPY } from "@/lib/sites/copy";

export function DomainWrongRecordsTable({
  rows,
}: {
  rows: WrongRecordRow[];
}) {
  if (!rows.length) return null;

  return (
    <div className="mt-6">
      <table className="w-full border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs leading-4 text-ink-2">
            <th className="pb-3 pr-4 font-medium">Type</th>
            <th className="pb-3 pr-4 font-medium">Name</th>
            <th className="pb-3 pr-4 font-medium">Found</th>
            <th className="pb-3 font-medium">Should be</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={`${row.type}-${row.name}`}
              className="border-b border-line last:border-b-0 [&>td]:h-10 [&>td]:align-middle"
            >
              <td className="pr-4 font-medium text-ink">{row.type}</td>
              <td className="pr-4 text-ink">{row.name}</td>
              <td className="break-all pr-4 text-ink" title={row.found}>
                {row.found}
              </td>
              <td className="break-all text-ink" title={row.shouldBe}>
                {row.shouldBe}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs leading-4 text-ink-3">
        {AREA_COPY.domainWrongRecordsCaption}
      </p>
    </div>
  );
}