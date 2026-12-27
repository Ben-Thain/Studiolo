"use client";

import Image from "next/image";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { Icon } from "@/components/ui/icons";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { FONT_FAMILIES, SIZE_STEPS } from "@/editor/fonts";
import { ensureFontFace } from "@/lib/editor/load-font";
import type { EditorCommand } from "@/editor/command-types";
import type { EditorDoc, EditorElement } from "@/editor/types";
import {
  imageThumbUrl,
  mobileBlockEditTitle,
  mobileBlockLinkValue,
  parseMobileBlockLink,
} from "@/lib/editor/mobile-block-edit";
import { cn } from "@/lib/utils";

const inputClass =
  "mt-1.5 w-full rounded-[10px] border border-black/[0.08] bg-[#FFFFFF] px-3 py-2.5 text-[16px] leading-6 text-[#0A0A0A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-[#0A0A0A]/15";
const labelClass = "text-[13px] font-medium text-[#525252]";

export function MobileBlockEditSheet({
  open,
  doc,
  element,
  onClose,
  onRun,
  onReplace,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onAsk,
  onDelete,
}: {
  open: boolean;
  doc: EditorDoc;
  element: EditorElement | null;
  onClose: () => void;
  onRun: (command: EditorCommand) => void;
  onReplace: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onAsk: () => void;
  onDelete: () => void;
}) {
  if (!element) return null;
  const title = mobileBlockEditTitle(element);
  const thumb = imageThumbUrl(doc, element);
  const linkValue = mobileBlockLinkValue(element);

  return (
    <MobileBottomSheet
      open={open}
      onClose={onClose}
      title={title}
      meta={element.name}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 pb-4">
          {element.type === "text" ? (
            <TextFields element={element} onRun={onRun} linkValue={linkValue} />
          ) : null}
          {element.type === "image" ? (
            <ImageFields
              element={element}
              thumb={thumb}
              onRun={onRun}
              onReplace={onReplace}
              linkValue={linkValue}
            />
          ) : null}
          {element.type === "form" ? (
            <FormFields element={element} onRun={onRun} />
          ) : null}
          {element.type === "nav" ? (
            <p className="text-[15px] leading-6 text-[#525252]">
              Shows pages that are in the menu.
            </p>
          ) : null}
        </div>
        <MobileBlockActionRow
          onMoveUp={onMoveUp}
          onMoveDown={onMoveDown}
          onDuplicate={onDuplicate}
          onAsk={onAsk}
          onDelete={onDelete}
        />
      </div>
    </MobileBottomSheet>
  );
}

function TextFields({
  element,
  onRun,
  linkValue,
}: {
  element: EditorElement;
  onRun: (command: EditorCommand) => void;
  linkValue: string;
}) {
  return (
    <>
      <label className={labelClass}>
        Text
        <textarea
          key={`text-${element.id}-${String(element.content.text ?? "")}`}
          className={cn(inputClass, "min-h-[120px] resize-y")}
          defaultValue={String(element.content.text ?? "")}
          onBlur={(event) => {
            const text = event.target.value;
            if (String(element.content.text ?? "") === text) return;
            onRun({
              type: "updateContent",
              elementId: element.id,
              content: { text },
            });
          }}
        />
      </label>
      <label className={labelClass}>
        Font
        <select
          className={inputClass}
          value={String(element.content.fontFamily ?? "Inter")}
          onFocus={() => FONT_FAMILIES.forEach((family) => ensureFontFace(family))}
          onChange={(event) => {
            ensureFontFace(event.target.value);
            onRun({
              type: "updateContent",
              elementId: element.id,
              content: { fontFamily: event.target.value },
            });
          }}
        >
          {FONT_FAMILIES.map((family) => (
            <option key={family} value={family}>
              {family}
            </option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        Size
        <select
          className={inputClass}
          value={String(element.content.fontSize ?? 18)}
          onChange={(event) =>
            onRun({
              type: "updateContent",
              elementId: element.id,
              content: { fontSize: Number(event.target.value) },
            })
          }
        >
          {SIZE_STEPS.map((step) => (
            <option key={step} value={step}>
              {step}
            </option>
          ))}
        </select>
      </label>
      <Segmented
        label="Style"
        value={String(element.content.fontWeight ?? 400)}
        options={[
          { value: "400", label: "Regular" },
          { value: "500", label: "Medium" },
        ]}
        onChange={(value) =>
          onRun({
            type: "updateContent",
            elementId: element.id,
            content: { fontWeight: Number(value) === 500 ? 500 : 400 },
          })
        }
      />
      <Segmented
        label="Align"
        value={String(element.content.align ?? "left")}
        options={[
          { value: "left", label: "Left" },
          { value: "center", label: "Centre" },
          { value: "right", label: "Right" },
        ]}
        onChange={(value) =>
          onRun({
            type: "updateContent",
            elementId: element.id,
            content: { align: value },
          })
        }
      />
      <LinkField element={element} linkValue={linkValue} onRun={onRun} />
    </>
  );
}

function ImageFields({
  element,
  thumb,
  onRun,
  onReplace,
  linkValue,
}: {
  element: EditorElement;
  thumb?: string;
  onRun: (command: EditorCommand) => void;
  onReplace: () => void;
  linkValue: string;
}) {
  return (
    <>
      <div className="relative flex h-36 items-center justify-center overflow-hidden rounded-[12px] border border-black/[0.08] bg-[#F7F7F7]">
        {thumb ? (
          <Image
            src={thumb}
            alt=""
            fill
            unoptimized
            className="object-cover"
            sizes="360px"
          />
        ) : (
          <span className="text-[13px] text-[#737373]">{element.name}</span>
        )}
      </div>
      <Button
        type="button"
        variant="primary"
        size="touch"
        className="w-full touch-manipulation"
        onClick={onReplace}
      >
        Replace photo
      </Button>
      <label className={labelClass}>
        Alt text
        <textarea
          key={`alt-${element.id}-${String(element.content.alt ?? "")}`}
          className={cn(inputClass, "min-h-[88px]")}
          defaultValue={String(element.content.alt ?? "")}
          placeholder="Describe the image for screen readers"
          onBlur={(event) => {
            const alt = event.target.value;
            if (String(element.content.alt ?? "") === alt) return;
            onRun({
              type: "updateContent",
              elementId: element.id,
              content: { alt },
            });
          }}
        />
      </label>
      <Segmented
        label="Aspect"
        value={element.content.aspectLocked === false ? "free" : "locked"}
        options={[
          { value: "locked", label: "Locked" },
          { value: "free", label: "Free" },
        ]}
        onChange={(value) =>
          onRun({
            type: "updateContent",
            elementId: element.id,
            content: { aspectLocked: value !== "free" },
          })
        }
      />
      <LinkField element={element} linkValue={linkValue} onRun={onRun} />
    </>
  );
}

function FormFields({
  element,
  onRun,
}: {
  element: EditorElement;
  onRun: (command: EditorCommand) => void;
}) {
  return (
    <label className={labelClass}>
      Button label
      <input
        key={`label-${element.id}-${String(element.content.buttonLabel ?? "")}`}
        className={inputClass}
        defaultValue={String(element.content.buttonLabel ?? "")}
        onBlur={(event) => {
          const buttonLabel = event.target.value;
          if (String(element.content.buttonLabel ?? "") === buttonLabel) return;
          onRun({
            type: "updateContent",
            elementId: element.id,
            content: { buttonLabel },
          });
        }}
      />
    </label>
  );
}

function LinkField({
  element,
  linkValue,
  onRun,
}: {
  element: EditorElement;
  linkValue: string;
  onRun: (command: EditorCommand) => void;
}) {
  return (
    <label className={labelClass}>
      Link
      <input
        key={`link-${element.id}-${linkValue}`}
        className={inputClass}
        placeholder="URL, email or page"
        defaultValue={linkValue}
        onBlur={(event) => {
          const trimmed = event.target.value.trim();
          const parsed = parseMobileBlockLink(trimmed);
          if (!parsed) {
            onRun({ type: "setLink", elementId: element.id, link: null });
            return;
          }
          onRun({
            type: "setLink",
            elementId: element.id,
            link: parsed,
          });
        }}
      />
    </label>
  );
}

function MobileBlockActionRow({
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onAsk,
  onDelete,
}: {
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onAsk: () => void;
  onDelete: () => void;
}) {
  const btn =
    "inline-flex min-h-11 flex-1 touch-manipulation items-center justify-center rounded-full border border-black/[0.08] bg-[#FFFFFF] px-2 text-[13px] font-medium text-[#0A0A0A] active:bg-black/[0.04]";
  return (
    <div className="shrink-0 border-t border-black/[0.06] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
      <div className="flex flex-wrap gap-2">
        <button type="button" className={btn} onClick={onMoveUp}>
          Move up
        </button>
        <button type="button" className={btn} onClick={onMoveDown}>
          Move down
        </button>
        <button type="button" className={btn} onClick={onDuplicate}>
          Duplicate
        </button>
        <button type="button" className={btn} onClick={onAsk}>
          Ask
        </button>
        <button
          type="button"
          className={cn(btn, "text-[#B91C1C]")}
          onClick={onDelete}
        >
          Delete
        </button>
      </div>
    </div>
  );
}