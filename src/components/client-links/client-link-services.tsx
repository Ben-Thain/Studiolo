import { CLIENT_COPY } from "@/lib/sites/copy";
import type { ClientLinkServiceRow } from "@/lib/client-links/types";

function formatPrice(n: number) {
  return n.toLocaleString("en-GB");
}

export function ClientLinkServices({
  services,
}: {
  services: ClientLinkServiceRow[];
}) {
  if (!services.length) return null;
  return (
    <section className="mt-16 w-full px-6 md:mt-24 md:px-24">
      <div className="w-full max-w-[760px]">
        <h2 className="text-[13px] leading-5 text-ink-3">
          {CLIENT_COPY.workingTogether}
        </h2>
        <ul className="mt-4 border-b border-line">
          {services.map((row) => (
            <li
              key={row.name}
              className="flex items-start justify-between gap-4 border-t border-line py-4 md:py-5"
            >
              <div className="min-w-0">
                <p className="text-base leading-6 text-ink md:text-lg md:leading-[26px]">
                  {row.name}
                </p>
                {row.line ? (
                  <p className="mt-1 text-sm leading-[22px] text-ink-3">
                    {row.line}
                  </p>
                ) : null}
              </div>
              <p className="shrink-0 text-base leading-6 font-normal tabular-nums text-ink md:text-lg md:leading-[26px]">
                {CLIENT_COPY.fromPrice(formatPrice(row.price))}
              </p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-5 text-ink-3">
          {CLIENT_COPY.pricesFootnote}
        </p>
      </div>
    </section>
  );
}
