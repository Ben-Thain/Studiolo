import { holdLineFor } from "@/lib/client-links/hold";
import { CLIENT_COPY } from "@/lib/sites/copy";

export function ClientLinkNoteBand({
  name,
  note,
  holdText,
  holdUntil,
}: {
  name: string;
  note: string | null;
  holdText: string | null;
  holdUntil: string | null;
}) {
  const today = new Date().toISOString().slice(0, 10);
  const hold = holdLineFor(
    { hold_text: holdText, hold_until: holdUntil },
    today,
  );
  return (
    <div className="border-b border-line bg-fill-hover">
      <div className="mx-auto w-full max-w-none px-6 pt-4 pb-6 md:px-24 md:py-6">
        <p className="text-[13px] leading-5 font-medium text-ink-3">
          {CLIENT_COPY.forName(name)}
        </p>
        {note ? (
          <p className="mt-1 max-w-[760px] text-base leading-6 text-ink">
            {note}
          </p>
        ) : null}
        {hold ? (
          <p className="mt-2 text-sm leading-5 text-ink-2 md:mt-2 md:mt-2 max-md:mt-3">
            {hold}
          </p>
        ) : null}
      </div>
    </div>
  );
}
