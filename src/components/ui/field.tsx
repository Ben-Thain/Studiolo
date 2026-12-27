import {
  cloneElement,
  type ComponentPropsWithRef,
  isValidElement,
  useId,
  type InputHTMLAttributes,
  type ReactElement,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { cn } from "@/lib/utils";
import { Icon } from "./icons";

const controlClass =
  "w-full rounded-control border border-[#E2E2E2] bg-bg px-3 text-ink placeholder:text-ink-3 focus-visible:border-ink disabled:bg-surface-2 disabled:text-ink-4 aria-invalid:border-error";

const recessedClass =
  "w-full rounded-[14px] border border-transparent bg-[#F2F2F4] px-3 text-ink placeholder:text-ink-3 focus-visible:border-black/[0.14] focus-visible:bg-[#FFFFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black/[0.14] disabled:bg-[#EFEFF1] disabled:text-ink-4 aria-invalid:border-error/40 aria-invalid:ring-2 aria-invalid:ring-error/30";

const responsiveHeight =
  "h-12 text-base min-[900px]:h-9 min-[900px]:text-sm";

/**
 * desktop: 32px. touch: 48px. block: the full-width auth and landing controls,
 * 48px with 16px text below 900px and 40px with 14px text from 900px.
 * Unset: 48px below 640px, 32px from 640px.
 */
export type ControlSize = "desktop" | "touch" | "block";

function heightClass(size?: ControlSize) {
  if (size === "touch") return "h-12 text-base";
  if (size === "desktop") return "h-9 text-sm";
  if (size === "block")
    return "h-12 text-base min-[900px]:h-10 min-[900px]:text-sm";
  return responsiveHeight;
}

type Sized = { size?: ControlSize; touch?: boolean };

function resolveSize(
  size?: ControlSize,
  touch?: boolean,
): ControlSize | undefined {
  if (size) return size;
  if (touch) return "touch";
  return undefined;
}

export function Input({
  size,
  touch = false,
  recessed = false,
  className,
  ...props
}: Omit<ComponentPropsWithRef<"input">, "size"> & Sized & { recessed?: boolean }) {
  return (
    <input
      className={cn(
        recessed ? recessedClass : controlClass,
        heightClass(resolveSize(size, touch)),
        className,
      )}
      {...props}
    />
  );
}

export function Textarea({
  size,
  touch = false,
  recessed = false,
  className,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & Sized & { recessed?: boolean }) {
  const resolved = resolveSize(size, touch);
  return (
    <textarea
      className={cn(
        recessed ? recessedClass : controlClass,
        "min-h-20 py-2",
        resolved === "touch"
          ? "text-base"
          : resolved === "desktop"
            ? "text-sm"
            : "text-base min-[900px]:text-sm",
        className,
      )}
      {...props}
    />
  );
}

export function Select({
  size,
  touch = false,
  recessed = true,
  className,
  ...props
}: Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> &
  Sized & { recessed?: boolean }) {
  return (
    <select
      className={cn(
        recessed ? recessedClass : controlClass,
        heightClass(resolveSize(size, touch)),
        className,
      )}
      {...props}
    />
  );
}

/** v4 monochrome checkbox (replaces native unstyled boxes in forms). */
export function Checkbox({
  className,
  ...props
}: Omit<ComponentPropsWithRef<"input">, "type">) {
  return (
    <input
      type="checkbox"
      className={cn(
        "size-4 shrink-0 appearance-none rounded-[4px] border border-line bg-bg",
        "checked:border-ink checked:bg-ink",
        "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink/40",
        "disabled:cursor-not-allowed disabled:opacity-40",
        className,
      )}
      {...props}
    />
  );
}

type FieldChildProps = {
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

type FieldProps = {
  label?: string;
  hint?: string;
  error?: string;
  /**
   * block: the auth forms. 8px between label and control; the label is 14px
   * below 900px and 12px from 900px. stacked: 8px gap, 12px label (the New
   * site form). Default: 4px gap, 12px label.
   */
  layout?: "default" | "block" | "stacked";
  children: ReactElement<FieldChildProps>;
};

export function Field({
  label,
  hint,
  error,
  layout = "default",
  children,
}: FieldProps) {
  const id = useId();
  const messageId = `${id}-message`;
  const control = isValidElement(children)
    ? cloneElement(children, {
        id,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error || hint ? messageId : undefined,
      })
    : children;

  return (
    <div
      className={cn(
        "flex flex-col",
        layout === "default" ? "gap-1.5" : "gap-2",
      )}
    >
      {label ? (
        <label
          htmlFor={id}
          className={cn(
            layout === "block"
              ? "text-sm min-[900px]:text-[13px]"
              : "text-[13px]",
            "leading-5 font-medium text-ink",
          )}
        >
          {label}
        </label>
      ) : null}
      {control}
      {error ? (
        <p
          id={messageId}
          className="mt-[5px] flex items-start gap-1.5 text-xs leading-4 text-error"
        >
          <Icon name="alert" size={14} className="mt-px shrink-0" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p id={messageId} className="mt-[5px] text-xs leading-4 text-ink-3">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type LockedInputProps = {
  value: string;
  label: string;
  size?: ControlSize;
  touch?: boolean;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

export function LockedInput({
  value,
  label,
  size,
  touch = false,
  id,
  "aria-invalid": ariaInvalid,
  "aria-describedby": ariaDescribedBy,
}: LockedInputProps) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-control border border-[#E2E2E2] bg-fill-hover px-3 text-ink-2 focus-within:border-ink focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink",
        heightClass(resolveSize(size, touch)),
      )}
    >
      <Icon name="lock" size={16} />
      <input
        id={id}
        readOnly
        value={value}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-label={id ? undefined : label}
        className="h-full min-w-0 flex-1 bg-transparent text-ink-2 outline-none"
      />
    </div>
  );
}

export function InputWithSuffix({
  value,
  prefix,
  suffix,
  size,
  touch = false,
  recessed = false,
  onChange,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "size"> &
  Sized & { prefix?: ReactNode; suffix?: ReactNode; recessed?: boolean }) {
  return (
    <div
      className={cn(
        recessed
          ? "flex items-center rounded-[10px] border-0 bg-[#F3F3F5] px-3 focus-within:outline focus-within:outline-2 focus-within:outline-offset-0 focus-within:outline-ink/20"
          : "flex items-center rounded-control border border-[#E2E2E2] bg-bg px-3 focus-within:border-ink focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink",
        !recessed && props["aria-invalid"] && "border-error",
        recessed && props["aria-invalid"] && "outline outline-2 outline-error/40",
        heightClass(resolveSize(size, touch)),
      )}
    >
      {prefix ? <span className="shrink-0 text-ink-3">{prefix}</span> : null}
      <input
        value={value}
        onChange={onChange}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-3",
          prefix ? "pl-2" : "",
          suffix ? "pr-2" : "",
        )}
        {...props}
      />
      {suffix ? <span className="shrink-0 text-ink-3">{suffix}</span> : null}
    </div>
  );
}
