"use client";

import { Icon } from "@/components/ui/icons";
import { orderedSectionsForPage } from "@/editor/section-order";
import type { EditorDoc, EditorElement } from "@/editor/types";
import { cn } from "@/lib/utils";

function elementsIn(doc: EditorDoc, sectionId: string): EditorElement[] {
  return doc.elements
    .filter((element) => element.sectionId === sectionId)
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export function EditorLayersList({
  doc,
  pageId,
  layout,
  selectedId,
  onSelect,
  renameId,
  onRenameStart,
  onRenameCommit,
  onRenameEnd,
  onReorderSection,
}: {
  doc: EditorDoc;
  pageId: string;
  layout: "desktop" | "mobile";
  selectedId: string | null;
  onSelect: (id: string) => void;
  renameId: string | null;
  onRenameStart: (id: string) => void;
  onRenameCommit: (id: string, name: string) => void;
  onRenameEnd: () => void;
  onReorderSection: (sectionId: string, swapOrder: number) => void;
}) {
  return (
    <ul aria-label="Layers" className="pb-2">
      {orderedSectionsForPage(doc, pageId).map((section) => (
        <li key={section.id}>
          <div
            className="flex h-14 cursor-grab items-center px-4 text-base font-medium text-ink touch-manipulation"
            onPointerDown={(event) => {
              const startY = event.clientY;
              const startOrder = section.sortOrder;
              const move = (ev: PointerEvent) => {
                if (Math.abs(ev.clientY - startY) < 12) return;
                const sections = orderedSectionsForPage(doc, pageId);
                const index = sections.findIndex((item) => item.id === section.id);
                const next = ev.clientY > startY ? index + 1 : index - 1;
                const swap = sections[next];
                if (!swap || swap.sortOrder === startOrder) return;
                onReorderSection(section.id, swap.sortOrder);
                window.removeEventListener("pointermove", move);
              };
              window.addEventListener("pointermove", move);
              window.addEventListener(
                "pointerup",
                () => window.removeEventListener("pointermove", move),
                { once: true },
              );
            }}
          >
            <Icon name="chevron-down" size={20} className="mr-2 text-ink-2" />
            {section.name}
          </div>
          <ul>
            {[...elementsIn(doc, section.id)]
              .sort((a, b) => {
                const zOf = (id: string) =>
                  doc.layouts.find(
                    (item) =>
                      item.elementId === id && item.breakpoint === layout,
                  )?.z ?? 0;
                return zOf(b.id) - zOf(a.id);
              })
              .map((element) => (
                <li key={element.id}>
                  <button
                    type="button"
                    className={cn(
                      "flex h-14 w-full items-center gap-3 py-0 pr-4 pl-10 text-left text-base text-ink",
                      element.id === selectedId && "bg-fill-selected font-medium",
                    )}
                    onClick={() => onSelect(element.id)}
                    onDoubleClick={() => onRenameStart(element.id)}
                  >
                    <Icon
                      name={element.type === "image" ? "image" : "text"}
                      size={20}
                      className="text-ink-2"
                    />
                    {renameId === element.id ? (
                      <input
                        autoFocus
                        aria-label={`Rename ${element.name}`}
                        defaultValue={element.name}
                        className="min-w-0 flex-1 bg-transparent text-base outline-none"
                        onClick={(event) => event.stopPropagation()}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") {
                            onRenameCommit(
                              element.id,
                              event.currentTarget.value,
                            );
                            onRenameEnd();
                          }
                          if (event.key === "Escape") onRenameEnd();
                        }}
                        onBlur={() => onRenameEnd()}
                      />
                    ) : (
                      <span className="truncate">{element.name}</span>
                    )}
                  </button>
                </li>
              ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}