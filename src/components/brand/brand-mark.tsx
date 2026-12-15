import { cn } from "@/lib/utils";
import {
  BRAND_BOTTOM,
  BRAND_CROWN,
  BRAND_EM,
  BRAND_GAP_EM,
  LOCKUP_WIDTH,
  SYMBOL_PATH,
  SYMBOL_SMALL_PATH,
  SYMBOL_WIDTH,
  WORDMARK_PATH,
  WORDMARK_X,
} from "./brand-paths";

export { BRAND_GAP_EM };

type Props = {
  variant?: "lockup" | "symbol";
  size?: number;
  decorative?: boolean;
  className?: string;
};

export function BrandMark({
  variant = "lockup",
  size,
  decorative = false,
  className,
}: Props) {
  const a11y = decorative
    ? ({ "aria-hidden": true } as const)
    : ({ role: "img", "aria-label": "Studiolo" } as const);
  if (variant === "symbol") {
    const px = size ?? 16;
    if (px <= 32) {
      return (
        <svg
          width={px}
          height={px}
          viewBox="0 0 16 16"
          data-icon="brand-mark"
          className={cn("shrink-0", className)}
          focusable="false"
          {...a11y}
        >
          <path
            d={SYMBOL_SMALL_PATH}
            fill="currentColor"
            fillRule="evenodd"
            transform="translate(2 15)"
          />
        </svg>
      );
    }
    return (
      <svg
        height={px}
        width={(px * SYMBOL_WIDTH) / BRAND_CROWN}
        viewBox={`0 ${-BRAND_CROWN} ${SYMBOL_WIDTH} ${BRAND_CROWN}`}
        data-icon="brand-mark"
        className={cn("shrink-0", className)}
        focusable="false"
        {...a11y}
      >
        <path d={SYMBOL_PATH} fill="currentColor" fillRule="evenodd" />
      </svg>
    );
  }
  const fs = Math.max(16, size ?? 18);
  const h = BRAND_CROWN + BRAND_BOTTOM;
  return (
    <svg
      width={(fs * LOCKUP_WIDTH) / BRAND_EM}
      height={(fs * h) / BRAND_EM}
      viewBox={`0 ${-BRAND_CROWN} ${LOCKUP_WIDTH} ${h}`}
      data-icon="brand-mark"
      className={cn("shrink-0", className)}
      focusable="false"
      {...a11y}
    >
      <path d={SYMBOL_PATH} fill="currentColor" fillRule="evenodd" />
      <path
        d={WORDMARK_PATH}
        fill="currentColor"
        transform={`translate(${WORDMARK_X} 0)`}
      />
    </svg>
  );
}
