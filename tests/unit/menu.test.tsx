// @vitest-environment jsdom
/* eslint-disable react/display-name, @typescript-eslint/no-unused-vars */

import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("motion/react", async () => {
  const actual = await vi.importActual<typeof import("motion/react")>(
    "motion/react",
  );
  const strip = ({
    initial,
    animate,
    exit,
    transition,
    ...rest
  }: Record<string, unknown>) => rest;
  const tag =
    (name: string) =>
    ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
      React.createElement(name, strip(props), children);
  const MockPresence = ({
    children,
    onExitComplete,
  }: {
    children: React.ReactNode;
    onExitComplete?: () => void;
  }) => {
    const had = React.useRef(false);
    React.useEffect(() => {
      const has = Boolean(children);
      if (had.current && !has) onExitComplete?.();
      had.current = has;
    }, [children, onExitComplete]);
    return children;
  };
  return {
    ...actual,
    AnimatePresence: MockPresence,
    motion: {
      div: tag("div"),
    },
    useReducedMotion: () => false,
  };
});

import { Menu } from "@/components/ui/menu";

afterEach(() => {
  cleanup();
});

const items = [
  { id: "duplicate", label: "Duplicate" },
  { id: "view", label: "View live" },
  { id: "rename", label: "Rename", disabled: true },
  { type: "separator" as const, id: "sep" },
  { id: "delete", label: "Delete", destructive: true },
];

describe("Menu", () => {
  it("with every item disabled, focuses the menu so Escape still closes it", async () => {
    const user = userEvent.setup();
    render(
      <Menu
        trigger={<button type="button">Actions</button>}
        items={[
          { id: "duplicate", label: "Duplicate", disabled: true },
          { id: "delete", label: "Delete", disabled: true },
        ]}
      />,
    );
    const trigger = screen.getByRole("button", { name: "Actions" });
    await user.click(trigger);
    const menu = await screen.findByRole("menu");
    await vi.waitFor(() => expect(document.activeElement).toBe(menu));
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("moves with the keyboard, selects, and restores focus", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <Menu
        trigger={<button type="button">Actions</button>}
        items={items.map((item) =>
          item.id === "view" ? { ...item, onSelect } : item,
        )}
      />,
    );

    const trigger = screen.getByRole("button", { name: "Actions" });
    await user.click(trigger);

    const duplicate = screen.getByRole("menuitem", { name: "Duplicate" });
    expect(document.activeElement).toBe(duplicate);

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "View live" }),
    );

    await user.keyboard("{ArrowDown}");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "Delete" }),
    );
    expect(screen.getByRole("menuitem", { name: "Rename" })).toBeTruthy();

    await user.keyboard("{ArrowUp}");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "View live" }),
    );

    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });

  it("closes on Escape and jumps with type-ahead", async () => {
    const user = userEvent.setup();
    render(
      <Menu trigger={<button type="button">Actions</button>} items={items} />,
    );

    const trigger = screen.getByRole("button", { name: "Actions" });
    await user.click(trigger);
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    await user.click(trigger);
    await user.keyboard("v");
    expect(document.activeElement).toBe(
      screen.getByRole("menuitem", { name: "View live" }),
    );
  });

  it("focuses the first item only after the panel is visible", async () => {
    const user = userEvent.setup();
    const seen: string[] = [];
    const original = HTMLElement.prototype.focus;
    HTMLElement.prototype.focus = function focus(this: HTMLElement, ...args) {
      if (this.getAttribute("role") === "menuitem") {
        seen.push(getComputedStyle(this).visibility);
      }
      return original.apply(this, args);
    };

    try {
      render(
        <Menu
          trigger={<button type="button">Open menu</button>}
          items={items}
        />,
      );
      await user.click(screen.getByRole("button", { name: "Open menu" }));
      await new Promise((resolve) => {
        requestAnimationFrame(() => resolve(undefined));
      });

      const menu = screen.getByRole("menu");
      expect(getComputedStyle(menu).visibility).toBe("visible");
      expect(document.activeElement?.getAttribute("role")).toBe("menuitem");
      expect(seen).toContain("visible");
      expect(seen).not.toContain("hidden");
    } finally {
      HTMLElement.prototype.focus = original;
    }
  });

  it("removes the menu on Tab", async () => {
    const user = userEvent.setup();
    render(
      <>
        <Menu trigger={<button type="button">Actions</button>} items={items} />
        <button type="button">After</button>
      </>,
    );
    const trigger = screen.getByRole("button", { name: "Actions" });
    await user.click(trigger);
    expect(document.activeElement?.getAttribute("role")).toBe("menuitem");
    await user.tab();
    expect(screen.queryByRole("menu")).toBeNull();
  });
});
