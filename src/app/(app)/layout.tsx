import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AgentChrome } from "@/components/agent/agent-chrome";
import { AgentProvider } from "@/components/agent/agent-provider";
import { ToastProvider } from "@/components/ui/toast";
import { loadBloubPrefsForSession } from "@/lib/agent/server-prefs";
import { appBrandMetadata } from "@/lib/brand/metadata";
import { getPublicEnv } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: new URL(getPublicEnv().NEXT_PUBLIC_APP_URL),
  ...appBrandMetadata,
};

// One toast provider for the signed-in app, so a toast raised on one screen
// (e.g. Duplicate) survives the navigation it triggers.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const initialPrefs = await loadBloubPrefsForSession();
  return (
    <ToastProvider>
      <AgentProvider initialPrefs={initialPrefs}>
        {children}
        <AgentChrome />
      </AgentProvider>
    </ToastProvider>
  );
}