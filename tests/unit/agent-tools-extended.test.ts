import { describe, expect, it } from "vitest";
import { getAgentTool, listAgentTools } from "@/lib/agent/registry";
import {
  collectForbiddenGeminiSchemaKeys,
  zodToGeminiParameters,
} from "@/lib/agent/schema";

const NEW_TOOLS = [
  "audit_site",
  "update_site_metadata",
  "duplicate_site",
  "list_deleted_sites",
  "restore_site",
  "create_client_room",
  "delete_room_todo",
  "update_room_links",
] as const;

describe("extended Bloub tools", () => {
  it("registers every new tool with Gemini-safe schemas", () => {
    const names = listAgentTools().map((tool) => tool.name);
    for (const name of NEW_TOOLS) {
      expect(names).toContain(name);
      const tool = getAgentTool(name);
      expect(tool).toBeDefined();
      const parameters = zodToGeminiParameters(tool!.inputSchema);
      expect(collectForbiddenGeminiSchemaKeys(parameters)).toEqual([]);
      expect(parameters.type).toBe("object");
    }
  });
});