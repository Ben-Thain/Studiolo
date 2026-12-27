import Link from "next/link";
import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

export type ButtonVariant =
  "primary" | "secondary" | "ghost" | "danger" | "destructive";

/**
 * sm: 32px with 13px text (the home and settings actions). desktop: 32px.
 * lg: 40px. touch-sm: 48px with 16px text below 640px, sm from 640px. touch: 48px. nav: 44px hit area around a 36px
 * pill. block: the full-width auth and landing buttons, 48px with 16px text
 * below 900px and 40px with 14px text from 900px. Unset: 48px below 640px,
 * 32px from 640px.
 */
export type ButtonSize =
  "sm" | "form" | "lg" | "touch" | "nav" | "desktop" | "block" | "touch-sm";

export type ForceState = "hover" | "active" | "focus" | "disabled" | "loading";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-ink text-bg enabled:hover:bg-ink-hover enabled:active:bg-ink-hover",
  secondary:
    "border border-[#E2E2E2] bg-bg text-ink enabled:hover:bg-fill-hover enabled:active:bg-fill-selected",
  ghost:
    "bg-transparent text-ink enabled:hover:bg-fill-hover enabled:active:bg-fill-selected",
  danger:
    "bg-transparent text-error enabled:hover:bg-fill-hover enabled:active:bg-fill-selected",
  destructive:
    "bg-error text-bg enabled:hover:bg-error-hover enabled:active:bg-error-hover",
};

// Links have no :enabled state, so hover and active apply directly. Spelled
// out (not derived) so Tailwind sees every class.
const linkVariants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-bg hover:bg-ink-hover active:bg-ink-hover",
  secondary:
    "border border-[#E2E2E2] bg-bg text-ink hover:bg-fill-hover active:bg-fill-selected",
  ghost: "bg-transparent text-ink hover:bg-fill-hover active:bg-fill-selected",
  danger:
    "bg-transparent text-error hover:bg-fill-hover active:bg-fill-selected",
  destructive: "bg-error text-bg hover:bg-error-hover active:bg-error-hover",
};

// aria-disabled ("Available soon"): the normal look, but no hover or press
// change, since nothing happens.
const staticVariants: Record<ButtonVariant, string> = {
  primary: "bg-ink text-bg cursor-not-allowed",
  secondary: "border border-[#E2E2E2] bg-bg text-ink cursor-not-allowed",
  ghost: "bg-transparent text-ink cursor-not-allowed",
  danger: "bg-transparent text-error cursor-not-allowed",
  destructive: "bg-error text-bg cursor-not-allowed",
};

const disabledVariants: Record<ButtonVariant, string> = {
  primary: "border-0 bg-[#F4F4F4] text-ink-disabled",
  secondary: "border border-[#E2E2E2] bg-bg text-ink-4",
  ghost: "bg-transparent text-ink-4",
  danger: "bg-transparent text-ink-4",
  destructive: "bg-surface-2 text-ink-4",
};

const sizes: Record<Exclude<ButtonSize, "nav">, string> = {
  sm: "h-8 gap-2 px-[11px] text-[13px]",
  form: "h-9 gap-2 px-3.5 text-[13.5px]",
  desktop: "h-8 gap-2 px-3 text-sm",
  lg: "h-10 gap-2 px-4 text-sm",
  touch: "h-12 gap-2 px-4 text-base",
  block: "h-12 gap-2 px-4 text-base min-[900px]:h-10 min-[900px]:text-sm",
  "touch-sm": "h-12 gap-2 px-4 text-base sm:h-8 sm:px-3 sm:text-[13px]",
};

const responsiveSize =
  "h-12 gap-2 px-4 text-base sm:h-8 sm:gap-2 sm:px-3 sm:text-sm";

type ButtonProps = ComponentPropsWithRef<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: ReactNode;
  chevron?: boolean;
  loading?: boolean;
  forceState?: ForceState;
  /** Renders a next/link with the same look. Not for size "nav". */
  href?: string;
};

export function Button({
  variant = "primary",
  size,
  icon,
  chevron = false,
  loading = false,
  forceState,
  className,
  children,
  disabled,
  type = "button",
  href,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading || forceState === "disabled";
  const isLoading = loading || forceState === "loading";
  const ariaDisabled =
    props["aria-disabled"] === true || props["aria-disabled"] === "true";
  const visual = cn(
    ariaDisabled ? staticVariants[variant] : variants[variant],
    isDisabled && disabledVariants[variant],
  );
  const content = (
    <>
      {isLoading ? <Spinner /> : icon}
      {children}
      {chevron ? <Icon name="chevron-down" size={14} /> : null}
    </>
  );

  if (href !== undefined && size !== "nav") {
    return (
      <Link
        href={href}
        data-variant={variant}
        id={props.id}
        aria-label={props["aria-label"]}
        prefetch
        className={cn(
          "pressable inline-flex shrink-0 items-center justify-center rounded-full font-medium whitespace-nowrap",
          linkVariants[variant],
          size ? sizes[size] : responsiveSize,
          className,
        )}
      >
        {icon}
        {children}
      </Link>
    );
  }

  if (size === "nav") {
    return (
      <button
        type={type}
        data-force-state={forceState}
        data-variant={variant}
        className={cn(
          "inline-flex h-11 items-center justify-center bg-transparent",
          className,
        )}
        disabled={isDisabled}
        aria-busy={isLoading || undefined}
        {...props}
      >
        <span
          className={cn(
            "pressable inline-flex h-9 items-center justify-center gap-2 rounded-full px-3 text-sm font-medium whitespace-nowrap",
            visual,
          )}
          data-force-state={forceState}
          data-variant={variant}
        >
          {content}
        </span>
      </button>
    );
  }

  return (
    <button
      type={type}
      data-force-state={forceState}
      data-variant={variant}
      className={cn(
        "pressable inline-flex shrink-0 items-center justify-center rounded-full font-medium whitespace-nowrap",
        "disabled:cursor-not-allowed",
        visual,
        size ? sizes[size] : responsiveSize,
        className,
      )}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {content}
    </button>
  );
}

function Spinner() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      className="motion-safe-spin animate-spin"
    >
      <circle
        cx="8"
        cy="8"
        r="5.25"
        stroke="currentColor"
        strokeOpacity="0.35"
        strokeWidth="1.5"
      />
      <path
        d="M13.25 8a5.25 5.25 0 0 0-5.25-5.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
