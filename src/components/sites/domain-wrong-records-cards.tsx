import type { WrongRecordRow } from "@/lib/domains/check-shared";

export function DomainWrongRecordsCards({ rows }: { rows: WrongRecordRow[] }) {
  if (!rows.length) return null;

  return (
    <ul className="mt-6 space-y-3 min-[900px]:hidden">
      {rows.map((row) => (
        <li
          key={`${row.type}-${row.name}`}
          className="rounded-lg border border-line px-4 py-3"
        >
          <p className="text-[13px] leading-5 text-ink-2">
            {row.type} · {row.name}
          </p>
          <p className="mt-2 text-[13px] leading-5 text-ink-3">
            Found{" "}
            <span className="break-all text-ink-2" title={row.found}>
              {row.found}
            </span>
          </p>
          <p className="mt-1 text-[13px] leading-5 text-ink-3">
            Should be{" "}
            <span className="break-all font-medium text-ink" title={row.shouldBe}>
              {row.shouldBe}
            </span>
          </p>
        </li>
      ))}
    </ul>
  );
}