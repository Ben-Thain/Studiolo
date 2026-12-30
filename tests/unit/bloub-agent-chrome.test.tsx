/** @vitest-environment jsdom */
import { render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("motion/react", async () => {
  const actual = await vi.importActual<typeof import("motion/react")>(
    "motion/react",
  );
  return {
    ...actual,
    AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
    motion: {
      span: ({ children, ...props }: React.ComponentProps<"span">) => (
        <span {...props}>{children}</span>
      ),
      div: ({ children, ...props }: React.ComponentProps<"div">) => (
        <div {...props}>{children}</div>
      ),
      aside: ({ children, ...props }: React.ComponentProps<"aside">) => (
        <aside {...props}>{children}</aside>
      ),
      button: ({ children, ...props }: React.ComponentProps<"button">) => (
        <button {...props}>{children}</button>
      ),
    },
  };
});

vi.mock("next/navigation", () => ({
  usePathname: () => "/sites",
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/hooks/use-phone-viewport", () => ({
  usePhoneViewport: () => false,
}));

vi.mock("@/hooks/use-client-mounted", () => ({
  useClientMounted: () => true,
}));

vi.mock("@meowsora/bloub", () => ({
  BloubBot: () => <span data-testid="bloub-bot" />,
}));

import { AgentProvider } from "@/components/agent/agent-provider";
import { AgentChrome } from "@/components/agent/agent-chrome";

describe("AgentChrome icons", () => {
  it("renders Lucide send and undo icons instead of unicode symbols", async () => {
    render(
      <AgentProvider
        seedMessages={[
          {
            id: "a1",
            role: "assistant",
            text: "Updated copy.",
            undoToken: "token",
            undoState: "ready",
          },
        ]}
      >
        <AgentChrome />
      </AgentProvider>,
    );

    const ask =
      screen.getByText("Cmd+K").closest("button") ??
      screen.getAllByRole("button", { name: "Ask Bloub" })[0];
    ask?.click();

    const aside = document.querySelector("aside");
    if (!aside) throw new Error("desktop Bloub aside missing");
    const undo = await within(aside).findByRole("button", { name: /undo/i });
    expect(undo.querySelector("svg")).not.toBeNull();
    expect(undo.textContent).not.toMatch(/↩/);

    const send = within(aside).getByRole("button", { name: /send/i });
    expect(send.querySelector("svg")).not.toBeNull();
    expect(send.textContent).not.toMatch(/↑/);
  });
});