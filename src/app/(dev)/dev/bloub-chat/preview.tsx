"use client";

import { useEffect } from "react";
import { AgentChrome } from "@/components/agent/agent-chrome";
import { AgentProvider, useAgent } from "@/components/agent/agent-provider";
import { useClientMounted } from "@/hooks/use-client-mounted";

const SAMPLE_MESSAGES = [
  { id: "u1", role: "user" as const, text: "hi" },
  {
    id: "a1",
    role: "assistant" as const,
    text: "Hey — I can list your sites, create a draft, or open one for you.",
  },
];

function OpenBloub() {
  const { setOpen } = useAgent();
  useEffect(() => {
    setOpen(true);
  }, [setOpen]);
  return null;
}

export type BloubPreviewVariant = "empty" | "chat" | "customiser" | "dock";

export function BloubMobilePreview({
  variant = "empty",
}: {
  variant?: BloubPreviewVariant;
}) {
  const mounted = useClientMounted();
  if (!mounted) return null;

  return (
    <AgentProvider
      seedMessages={variant === "chat" ? SAMPLE_MESSAGES : undefined}
    >
      <div className="min-h-dvh bg-white">
        {variant === "chat" || variant === "empty" ? <OpenBloub /> : null}
        <AgentChrome />
        {variant === "customiser" ? <CustomiserAutoOpen /> : null}
      </div>
    </AgentProvider>
  );
}

function CustomiserAutoOpen() {
  const { setOpen, setCustomiserOpen } = useAgent();
  useEffect(() => {
    setOpen(true);
    setCustomiserOpen(true);
  }, [setOpen, setCustomiserOpen]);
  return null;
}