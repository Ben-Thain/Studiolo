import "server-only";

import { clientTools } from "./tools/clients";
import { editorTools } from "./tools/editor";
import { navigationTools } from "./tools/navigation";
import { settingsTools } from "./tools/settings";
import { siteMetadataTools } from "./tools/site-metadata";
import { siteTools } from "./tools/sites";
import { statsTools } from "./tools/stats";
import type { AgentTool } from "./types";

const tools = [
  ...siteTools,
  ...siteMetadataTools,
  ...editorTools,
  ...clientTools,
  ...statsTools,
  ...settingsTools,
  ...navigationTools,
] as AgentTool[];

const byName = new Map(tools.map((tool) => [tool.name, tool]));

export function listAgentTools(): AgentTool[] {
  return tools;
}

export function getAgentTool(name: string): AgentTool | undefined {
  return byName.get(name);
}

export function registerAgentTool(tool: AgentTool) {
  if (byName.has(tool.name)) {
    throw new Error(`Agent tool already registered: ${tool.name}`);
  }
  tools.push(tool);
  byName.set(tool.name, tool);
}
