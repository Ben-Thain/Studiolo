"use client";

import { Icon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { MobileBottomSheet } from "@/components/ui/mobile-bottom-sheet";
import { orderedSectionsForPage } from "@/editor/section-order";
import type { EditorDoc } from "@/editor/types";
import {
  nextSectionSortOrder,
  sectionNeighborSortOrder,
  sectionOutlineLabel,
} from "@/lib/editor/mobile-sections-outline";
import { cn } from "@/lib/utils";

export function MobileSectionsSheet({
  open,
  doc,
  pageId,
  onClose,
  onJumpToSection,
  onReorderSection,
  onDeleteSection,
  onAddSection,
  onAddBlock,
}: {
  open: boolean;
  doc: EditorDoc;
  pageId: string;
  onClose: () => void;
  onJumpToSection: (sectionId: string) => void;
  onReorderSection: (sectionId: string, sortOrder: number) => void;
  onDeleteSection: (sectionId: string) => void;
  onAddSection: (sortOrder: number) => void;
  onAddBlock: () => void;
}) {
  const sections = orderedSectionsForPage(doc, pageId);

  return (
    <MobileBottomSheet open={open} onClose={onClose} title="Sections">
      <ul className="min-h-0 flex-1 overflow-y-auto pb-2">
        {sections.map((section) => {
          const label = sectionOutlineLabel(doc, section);
          const upOrder = sectionNeighborSortOrder(
            doc,
            pageId,
            section.id,
            -1,
          );
          const downOrder = sectionNeighborSortOrder(
            doc,
            pageId,
            section.id,
            1,
          );
          return (
            <li
              key={section.id}
              className="border-b border-black/[0.06] last:border-b-0"
            >
              <div className="flex min-h-[56px] items-center gap-2 px-4 py-2">
                <button
                  type="button"
                  className="min-w-0 flex-1 touch-manipulation text-left"
                  onClick={() => {
                    onJumpToSection(section.id);
                    onClose();
                  }}
                >
                  <span className="block truncate text-[16px] font-medium leading-6 text-[#0A0A0A]">
                    {label}
                  </span>
                  {label !== section.name ? (
                    <span className="block truncate text-[12px] leading-4 text-[#737373]">
                      {section.name}
                    </span>
                  ) : null}
                </button>
                <div className="flex shrink-0 items-center gap-1">
                  <IconButton
                    label="Move section up"
                    disabled={upOrder == null}
                    onClick={() => {
                      if (upOrder == null) return;
                      onReorderSection(section.id, upOrder);
                    }}
                  >
                    <Icon name="chevron-up" size={18} />
                  </IconButton>
                  <IconButton
                    label="Move section down"
                    disabled={downOrder == null}
                    onClick={() => {
                      if (downOrder == null) return;
                      onReorderSection(section.id, downOrder);
                    }}
                  >
                    <Icon name="chevron-down" size={18} />
                  </IconButton>
                  <IconButton
                    label="Remove section"
                    onClick={() => onDeleteSection(section.id)}
                  >
                    <Icon name="trash" size={16} className="text-[#B91C1C]" />
                  </IconButton>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <div className="shrink-0 space-y-2 border-t border-black/[0.06] px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">
        <Button
          type="button"
          variant="primary"
          size="touch"
          className="w-full touch-manipulation"
          onClick={() => {
            onAddSection(nextSectionSortOrder(doc, pageId));
            onClose();
          }}
        >
          + Add section
        </Button>
        <button
          type="button"
          className="flex h-11 w-full touch-manipulation items-center justify-center text-[15px] font-medium text-[#525252]"
          onClick={() => {
            onAddBlock();
            onClose();
          }}
        >
          Add text or image
        </button>
      </div>
    </MobileBottomSheet>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex size-10 touch-manipulation items-center justify-center rounded-full border border-black/[0.08] bg-[#FFFFFF] text-[#0A0A0A] active:bg-black/[0.04]",
        disabled && "opacity-35",
      )}
    >
      {children}
    </button>
  );
}
