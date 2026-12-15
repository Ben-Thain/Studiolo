import { BrandMark } from "@/components/brand/brand-mark";

type CreditProps = {
  href?: string;
};

export function StudioloCredit({
  href = "https://studiolo.page",
}: CreditProps) {
  return (
    <a
      href={href}
      rel="noopener"
      className="flex min-h-11 items-center justify-center gap-1.5 text-[13px] leading-5 font-normal text-ink-3 hover:text-ink focus-visible:text-ink"
    >
      <BrandMark
        variant="symbol"
        size={14}
        decorative
        className="text-current"
      />
      Made with Studiolo
    </a>
  );
}
