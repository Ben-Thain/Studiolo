/**
 * @vitest-environment jsdom
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  class ResizeObserverMock {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  vi.stubGlobal("ResizeObserver", ResizeObserverMock);
  HTMLElement.prototype.hasPointerCapture = () => true;
  HTMLElement.prototype.setPointerCapture = () => undefined;
  HTMLElement.prototype.releasePointerCapture = () => undefined;
});
import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { useCallback, useState } from "react";
import { EditorStage } from "@/components/sites/editor-stage";
import { AskBar } from "@/components/sites/ask/ask-bar";
import {
  askReticleElementId,
  resolveAskScopeId,
  shouldClearChipDismissal,
  shouldFocusCanvasItemOnPointerDown,
  shouldKeepAskDockExpanded,
} from "@/lib/editor/ask-selection";
import { rivertonHomeDoc } from "../fixtures/riverton-home";
import { RIVERTON_HOME } from "../fixtures/riverton-home";
import { createEmptyComposer } from "@/lib/ask/composer";

function EditorAskHarness() {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [chipDismissedFor, setChipDismissedFor] = useState<string | null>(null);
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const [dockShellMode, setDockShellMode] = useState<string>("");

  const askScopeId = resolveAskScopeId(selectedId, chipDismissedFor);
  const showSelectionChip = Boolean(askScopeId);

  const onSelect = useCallback(
    (id: string | null) => {
      setSelectedId(id);
      if (shouldClearChipDismissal(id, chipDismissedFor)) {
        setChipDismissedFor(null);
      }
    },
    [chipDismissedFor],
  );

  const pinExpanded = shouldKeepAskDockExpanded({
    selectedId,
    shiftMentionHintActive: false,
    showSelectionChip,
  });

  return (
    <div>
      <p data-testid="selected">{selectedId ?? ""}</p>
      <p data-testid="scope">{askScopeId ?? ""}</p>
      <p data-testid="reticle">
        {askReticleElementId(askScopeId, {
          shiftMentionMode: false,
          askBusy: false,
          highlightActive: false,
        }) ?? ""}
      </p>
      <EditorStage
        doc={rivertonHomeDoc}
        pageId={RIVERTON_HOME}
        layout="desktop"
        navTitles={["Home", "Contact"]}
        label="Home page"
        selectedId={selectedId}
        editingId={null}
        focusedId={focusedId}
        onSelect={onSelect}
        onFocus={setFocusedId}
        onEdit={() => {}}
        onCommitText={() => {}}
        onMove={() => {}}
        onResize={() => {}}
        onAutofit={() => {}}
        onMoveToSection={() => {}}
      />
      <AskBar
        variant="desktop"
        pageId={RIVERTON_HOME}
        view="desktop"
        doc={rivertonHomeDoc}
        segments={createEmptyComposer()}
        onSegmentsChange={() => {}}
        state="idle"
        error={null}
        partialMessage={null}
        statusLine={null}
        question={null}
        askOptions={[]}
        onSend={() => {}}
        onStop={() => {}}
        onSelectOption={() => {}}
        available
        used={0}
        limit={10}
        lastDoneApplied={0}
        showSelectionChip={showSelectionChip}
        selectionLabel="Block"
        onClearSelection={() => {
          if (selectedId) setChipDismissedFor(selectedId);
        }}
        attachments={[]}
        attachmentError={null}
        onAddFiles={() => {}}
        onRemoveAttachment={() => {}}
        onPickLibraryAsset={() => {}}
        canAddAttachments
        isUploading={false}
        pinExpanded={pinExpanded}
        onShellModeChange={setDockShellMode}
      />
      <p data-testid="dock-mode">{dockShellMode}</p>
    </div>
  );
}

describe("ask-selection helpers", () => {
  it("clears chip dismissal when selecting a different block", () => {
    expect(shouldClearChipDismissal("b", "a")).toBe(true);
    expect(resolveAskScopeId("b", "a")).toBe("b");
    expect(
      askReticleElementId("b", {
        shiftMentionMode: false,
        askBusy: false,
        highlightActive: false,
      }),
    ).toBe(null);
  });

  it("does not steal focus from the ask dock on canvas pointer down", () => {
    const dock = document.createElement("form");
    dock.setAttribute("data-ask-dock", "");
    const input = document.createElement("textarea");
    dock.append(input);
    document.body.append(dock);
    input.focus();
    expect(shouldFocusCanvasItemOnPointerDown(document.activeElement)).toBe(
      false,
    );
    dock.remove();
  });
});

describe("editor canvas click while Ask dock is open", () => {
  it("switches selection without collapsing the ask dock into compact mode", async () => {
    const first = "5a000000-0000-4000-8000-000000000103";
    const second = "5a000000-0000-4000-8000-000000000104";

    render(<EditorAskHarness />);

    const composer = screen.getByRole("textbox");
    act(() => composer.focus());

    const firstNode = document.querySelector(
      `[data-element-id="${first}"]`,
    ) as HTMLElement;
    const secondNode = document.querySelector(
      `[data-element-id="${second}"]`,
    ) as HTMLElement;
    expect(firstNode).toBeTruthy();
    expect(secondNode).toBeTruthy();

    const firstPointerDown = createEvent.pointerDown(firstNode, {
      button: 0,
      pointerId: 1,
    });
    await act(async () => {
      fireEvent(firstNode, firstPointerDown);
      fireEvent.pointerUp(firstNode, { button: 0, pointerId: 1 });
    });
    expect(firstPointerDown.defaultPrevented).toBe(true);
    expect(screen.getByTestId("selected").textContent).toBe(first);

    const secondPointerDown = createEvent.pointerDown(secondNode, {
      button: 0,
      pointerId: 2,
    });
    await act(async () => {
      fireEvent(secondNode, secondPointerDown);
      fireEvent.pointerUp(secondNode, { button: 0, pointerId: 2 });
    });
    expect(secondPointerDown.defaultPrevented).toBe(true);
    expect(screen.getByTestId("selected").textContent).toBe(second);
    expect(screen.getByTestId("scope").textContent).toBe(second);
    expect(screen.getByTestId("reticle").textContent).toBe("");
    expect(screen.getByTestId("dock-mode").textContent).not.toBe("compact");
    expect(document.activeElement).toBe(composer);
  });
});