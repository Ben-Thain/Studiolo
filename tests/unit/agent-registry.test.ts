import { describe, expect, it } from "vitest";
import { AGENT_TOOL_CATALOG } from "@/lib/agent/catalog";

describe("agent tool registry", () => {
  it("registers read, reversible, and confirm-required tools", () => {
    const names = AGENT_TOOL_CATALOG.map((tool) => tool.name);
    expect(names).toEqual(
      expect.arrayContaining([
        "list_sites",
        "edit_site",
        "publish_site",
        "send_client_reply",
        "delete_site",
        "navigate_to",
        "get_site_stats",
        "audit_site",
        "update_site_metadata",
        "create_client_room",
        "restore_site",
      ]),
    );
    expect(
      AGENT_TOOL_CATALOG.find((tool) => tool.name === "publish_site")?.safety,
    ).toBe("confirm_required");
    expect(
      AGENT_TOOL_CATALOG.find((tool) => tool.name === "edit_site")?.safety,
    ).toBe("reversible_write");
    expect(
      AGENT_TOOL_CATALOG.find((tool) => tool.name === "list_sites")?.safety,
    ).toBe("read");
  });
});
