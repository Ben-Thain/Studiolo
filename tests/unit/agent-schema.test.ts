import { describe, expect, it } from "vitest";
import { listAgentTools } from "@/lib/agent/registry";
import {
  collectForbiddenGeminiSchemaKeys,
  zodToGeminiParameters,
} from "@/lib/agent/schema";

describe("agent Gemini function declaration schemas", () => {
  it("sanitizes every registered tool schema for Gemini", () => {
    for (const tool of listAgentTools()) {
      const parameters = zodToGeminiParameters(tool.inputSchema);
      const forbidden = collectForbiddenGeminiSchemaKeys(parameters);
      expect(
        forbidden,
        `${tool.name} still has forbidden keys: ${forbidden.join(", ")}`,
      ).toEqual([]);
      expect(parameters.type).toBe("object");
    }
  });

  it("accepts empty-object tools without properties noise", () => {
    const listSites = listAgentTools().find((tool) => tool.name === "list_sites");
    expect(listSites).toBeDefined();
    const parameters = zodToGeminiParameters(listSites!.inputSchema);
    expect(parameters).toEqual({ type: "object" });
  });
});