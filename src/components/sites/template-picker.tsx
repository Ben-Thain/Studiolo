"use client";

import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Icon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";
import { listTemplates, type TemplateId } from "@/templates/index";

const TEMPLATES = listTemplates();

export function templatePreviewHref(
  id: string,
  options: { name?: string; layout?: "desktop" | "mobile"; back: string },
) {
  const params = new URLSearchParams();
  params.set("layout", options.layout ?? "desktop");
  params.set("back", options.back);
  if (options.name) params.set("name", options.name);
  return `/sites/templates/${id}?${params.toString()}`;
}

const V4_TEMPLATES = listTemplates().filter((t) => t.id !== "blank");
const BLANK_TEMPLATE = listTemplates().find((t) => t.id === "blank")!;

export function TemplatePicker({
  value,
  onChange,
  name = "",
  backTo,
  mobileNavigate = false,
  hideStartFrom = false,
  v4 = false,
}: {
  value: TemplateId;
  onChange: (id: TemplateId) => void;
  name?: string;
  /** Where Preview returns, without the template query. */
  backTo: string;
  /** Below 900px, a tap opens the preview (blank goes to step 2). */
  mobileNavigate?: boolean;
  /** Mobile new-site flow shows its own step line. */
  hideStartFrom?: boolean;
  /** v4 tactile grid: 3×2, 16:10, blank as recessed tile. */
  v4?: boolean;
}) {
  const router = useRouter();
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function backHref(id: string) {
    const params = new URLSearchParams();
    params.set("template", id);
    if (name) params.set("name", name);
    const joiner = backTo.includes("?") ? "&" : "?";
    return `${backTo}${joiner}${params.toString()}`;
  }

  function choose(id: TemplateId, index: number) {
    if (mobileNavigate && window.matchMedia("(max-width: 899px)").matches) {
      if (id === "blank") {
        const params = new URLSearchParams();
        params.set("new", "1");
        params.set("template", "blank");
        params.set("step", "2");
        if (name) params.set("name", name);
        router.push(`/sites?${params.toString()}`);
        return;
      }
      router.push(
        templatePreviewHref(id, {
          name,
          layout: "mobile",
          back: backHref(id),
        }),
      );
      return;
    }
    onChange(id);
    refs.current[index]?.focus();
  }

  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const delta =
      event.key === "ArrowRight" || event.key === "ArrowDown"
        ? 1
        : event.key === "ArrowLeft" || event.key === "ArrowUp"
          ? -1
          : 0;
    if (!delta) return;
    event.preventDefault();
    const list = v4 ? [...V4_TEMPLATES, BLANK_TEMPLATE] : TEMPLATES;
    const next = (index + delta + list.length) % list.length;
    const id = list[next]!.id;
    onChange(id);
    refs.current[next]?.focus();
  }

  const tiles = v4 ? [...V4_TEMPLATES, BLANK_TEMPLATE] : TEMPLATES;

  return (
    <div>
      {hideStartFrom ? (
        <span id="start-from" className="sr-only">
          Start from
        </span>
      ) : (
        <p
          id="start-from"
          className="text-[13px] leading-5 font-medium text-ink-2 min-[900px]:text-xs min-[900px]:leading-4"
        >
          Start from
        </p>
      )}
      <div
        role="radiogroup"
        aria-labelledby="start-from"
        className={cn(
          v4
            ? "grid grid-cols-2 gap-3 min-[600px]:grid-cols-3"
            : "grid grid-cols-2 gap-x-3 gap-y-4 min-[900px]:mt-3 min-[900px]:grid-cols-3 min-[900px]:gap-6",
          hideStartFrom && !v4 ? "" : v4 ? "" : "mt-3",
          !hideStartFrom && !v4 ? "" : v4 ? "mt-0" : "",
        )}
      >
        {tiles.map((template, index) => {
          const selected = template.id === value;
          const isBlank = template.id === "blank";
          return (
            <div key={template.id} className="group min-w-0">
              <div className="relative">
                <button
                  ref={(node) => {
                    refs.current[index] = node;
                  }}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={`${template.name}, ${template.audience}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => choose(template.id, index)}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  className="block w-full rounded-control text-left outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[rgba(10,10,10,0.4)]"
                >
                  <span
                    className={cn(
                      "relative block overflow-hidden rounded-xl",
                      v4 && isBlank
                        ? cn(
                            "flex aspect-[16/10] w-full items-center justify-center bg-[#F3F3F5] text-[13px] font-medium text-ink-2",
                            selected && "ring-2 ring-ink ring-offset-2",
                          )
                        : cn(
                            v4 ? "border-0" : "rounded-lg border border-line",
                            !v4 &&
                              selected &&
                              "outline outline-2 outline-offset-2 outline-ink",
                            v4 &&
                              selected &&
                              "ring-2 ring-ink ring-offset-2",
                          ),
                    )}
                  >
                    {v4 && isBlank ? (
                      "Start blank"
                    ) : (
                      <img
                        src={`/templates/${template.id}/thumb-desktop.webp`}
                        alt=""
                        className={cn(
                          "w-full object-cover object-top",
                          v4 ? "aspect-[16/10]" : "aspect-[4/3]",
                        )}
                      />
                    )}
                    {!isBlank && selected ? (
                      <span className="absolute top-2 right-2 flex size-5 items-center justify-center rounded-full bg-ink text-bg">
                        <Icon name="check" size={12} />
                      </span>
                    ) : null}
                  </span>
                  {!v4 || !isBlank ? (
                    <>
                      <span className="mt-2 block text-[15px] leading-5 text-ink max-[899px]:font-medium min-[900px]:text-[13px] min-[900px]:font-normal min-[900px]:leading-5">
                        {template.name}
                      </span>
                      {!v4 ? (
                        <span className="mt-0.5 block text-[13px] leading-[18px] text-ink-3 min-[900px]:text-xs min-[900px]:leading-4">
                          {template.audience}
                        </span>
                      ) : null}
                    </>
                  ) : null}
                </button>
                {!isBlank ? (
                  <a
                    href={templatePreviewHref(template.id, {
                      name,
                      back: backHref(template.id),
                    })}
                    className={cn(
                      v4
                        ? "absolute top-2 left-2 inline-flex h-7 items-center gap-1 rounded-full bg-white/95 px-2.5 text-xs leading-4 font-medium text-ink shadow-[0_1px_2px_rgba(0,0,0,0.08)]"
                        : "absolute right-2 bottom-[52px] hidden h-7 items-center gap-1 rounded-full bg-bg px-2.5 text-xs leading-4 font-medium text-ink shadow-float min-[900px]:group-hover:inline-flex min-[900px]:group-focus-within:inline-flex",
                      !v4 && selected && "min-[900px]:inline-flex",
                      v4 &&
                        "opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100",
                      v4 && selected && "opacity-100",
                    )}
                  >
                    <Icon name="eye" size={14} />
                    Preview
                  </a>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
