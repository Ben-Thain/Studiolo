"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import type { ExpressionId, ShapeId, StateId } from "@meowsora/bloub";
import { resolveBloubPresence } from "@/lib/agent/bloub-presence";
import {
  getBloubPrefsServerSnapshot,
  getBloubPrefsSnapshot,
  getTestingOverrideSnapshot,
  normalizeBloubPrefs,
  subscribeBloubPrefs,
  subscribeTestingOverride,
  writeBloubPrefsToStorage,
  writeTestingOverride,
  type BloubPrefs,
} from "@/lib/agent/prefs";
import {
  getAgentSiteMetaServerSnapshot,
  getAgentSiteMetaSnapshot,
  subscribeAgentSiteMeta,
} from "@/lib/agent/site-meta";
import { parseSse, parseSseTrailing } from "@/lib/agent/sse-parse";
import type {
  AgentConfirmCard,
  AgentSseEvent,
  AgentUiContext,
} from "@/lib/agent/types";

export type AgentMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  undoToken?: string;
  undoState?: "ready" | "undone";
  confirm?: AgentConfirmCard & { state?: "pending" | "confirmed" | "failed" };
};

type AgentContextValue = {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  messages: AgentMessage[];
  sending: boolean;
  bloubState: StateId;
  bloubExpression: ExpressionId;
  composerFocused: boolean;
  setComposerFocused: (focused: boolean) => void;
  sheetPop: boolean;
  prefs: BloubPrefs;
  setPrefs: (prefs: BloubPrefs) => void;
  customiserOpen: boolean;
  setCustomiserOpen: (open: boolean) => void;
  draft: string;
  setDraft: (value: string) => void;
  send: (text: string) => Promise<void>;
  undo: (messageId: string) => Promise<void>;
  confirm: (messageId: string) => Promise<void>;
  context: AgentUiContext;
  unreadHint: boolean;
  limitOpen: boolean;
  setLimitOpen: (open: boolean) => void;
  testingOverride: boolean;
  enableTestingOverride: () => void;
};

const AgentContext = createContext<AgentContextValue | null>(null);

function parseRoute(pathname: string): AgentUiContext {
  const site = pathname.match(/^\/sites\/([0-9a-f-]{36})(?:\/(.*))?$/i);
  if (!site) return { route: pathname };
  const rest = site[2] ?? "";
  const editor = rest.match(/^editor\/([0-9a-f-]{36})/i);
  const room = rest.match(/^clients\/([0-9a-f-]{36})/i);
  return {
    route: pathname,
    siteId: site[1],
    pageId: editor?.[1],
    roomId: room?.[1],
  };
}

export function AgentProvider({
  children,
  seedMessages,
}: {
  children: ReactNode;
  /** Dev/preview only — initial transcript without hitting the API. */
  seedMessages?: AgentMessage[];
}) {
  const pathname = usePathname();
  const router = useRouter();
  const siteMeta = useSyncExternalStore(
    subscribeAgentSiteMeta,
    getAgentSiteMetaSnapshot,
    getAgentSiteMetaServerSnapshot,
  );
  const context = useMemo(
    () => ({ ...parseRoute(pathname), siteName: siteMeta.siteName }),
    [pathname, siteMeta.siteName],
  );
  const [open, setOpenState] = useState(false);
  const [messages, setMessages] = useState<AgentMessage[]>(seedMessages ?? []);
  const [sending, setSending] = useState(false);
  const [happy, setHappy] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  const [sheetPop, setSheetPop] = useState(false);
  const prefs = useSyncExternalStore(
    subscribeBloubPrefs,
    getBloubPrefsSnapshot,
    getBloubPrefsServerSnapshot,
  );
  const testingOverride = useSyncExternalStore(
    subscribeTestingOverride,
    getTestingOverrideSnapshot,
    () => false,
  );
  const [customiserOpen, setCustomiserOpen] = useState(false);
  const [limitOpen, setLimitOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const setOpen = useCallback((next: boolean) => {
    setOpenState(next);
    if (next) {
      setSheetPop(true);
      window.setTimeout(() => setSheetPop(false), 700);
    }
  }, []);
  const pendingConfirm = messages.some(
    (message) => message.confirm?.state === "pending",
  );

  useEffect(() => {
    void fetch("/api/agent/preferences", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data) return;
        writeBloubPrefsToStorage(normalizeBloubPrefs(data));
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpenState((value) => {
          const next = !value;
          if (next) {
            setSheetPop(true);
            window.setTimeout(() => setSheetPop(false), 700);
          }
          return next;
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const setPrefs = useCallback((next: BloubPrefs) => {
    const normalized = normalizeBloubPrefs(next);
    writeBloubPrefsToStorage(normalized);
    void fetch("/api/agent/preferences", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(normalized),
    }).catch(() => undefined);
  }, []);

  const send = useCallback(
    async (text: string) => {
      const request = text.trim();
      if (!request || sending) return;
      setOpen(true);
      setSending(true);
      setDraft("");
      const userMessage: AgentMessage = {
        id: crypto.randomUUID(),
        role: "user",
        text: request,
      };
      setMessages((prev) => [...prev, userMessage]);
      try {
        const response = await fetch("/api/agent", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            request,
            messages: messages.map((message) => ({
              role: message.role,
              text: message.text,
            })),
            context,
            testingOverride,
          }),
        });
        if (!response.ok || !response.body) {
          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: "assistant",
              text: "Bloub couldn't reply. Try again.",
            },
          ]);
          return;
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let assistantId = crypto.randomUUID();
        let mutated = false;
        let sawAssistantText = false;

        const handleEvents = (events: AgentSseEvent[]) => {
          for (const event of events) {
            if (event.t === "text") {
              ensureAssistant();
              sawAssistantText = Boolean(event.text.trim());
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === assistantId
                    ? { ...message, text: event.text }
                    : message,
                ),
              );
            }
            if (
              event.t === "tool" &&
              event.summary &&
              event.summary !== "Waiting for confirmation."
            ) {
              ensureAssistant();
              sawAssistantText = Boolean(event.summary?.trim());
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === assistantId && !message.text
                    ? { ...message, text: event.summary ?? "" }
                    : message,
                ),
              );
            }
            if (event.t === "undo") {
              ensureAssistant();
              sawAssistantText = true;
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === assistantId
                    ? {
                        ...message,
                        undoToken: event.token,
                        undoState: "ready",
                      }
                    : message,
                ),
              );
              mutated = true;
            }
            if (event.t === "confirm") {
              sawAssistantText = true;
              setMessages((prev) => [
                ...prev,
                {
                  id: event.card.id,
                  role: "assistant",
                  text: "",
                  confirm: { ...event.card, state: "pending" },
                },
              ]);
              assistantId = crypto.randomUUID();
            }
            if (event.t === "navigate") {
              router.push(event.href);
            }
            if (event.t === "limit") setLimitOpen(true);
            if (event.t === "error") {
              ensureAssistant();
              sawAssistantText = true;
              setMessages((prev) =>
                prev.map((message) =>
                  message.id === assistantId
                    ? { ...message, text: event.message }
                    : message,
                ),
              );
            }
            if (event.t === "done") mutated = mutated || event.mutated;
          }
        };

        const ensureAssistant = () => {
          setMessages((prev) => {
            if (prev.some((message) => message.id === assistantId)) return prev;
            return [
              ...prev,
              { id: assistantId, role: "assistant", text: "" },
            ];
          });
        };
        while (true) {
          const { done, value } = await reader.read();
          if (value) {
            buffer += decoder.decode(value, { stream: true });
            const parsed = parseSse(buffer);
            buffer = parsed.rest;
            handleEvents(parsed.events);
          }
          if (done) {
            handleEvents(parseSseTrailing(buffer));
            break;
          }
        }
        if (!sawAssistantText) {
          const fallback = "Bloub couldn't show a reply. Try again.";
          setMessages((prev) => {
            const existing = prev.find((message) => message.id === assistantId);
            if (
              existing?.confirm ||
              existing?.undoToken ||
              existing?.text?.trim()
            ) {
              return prev;
            }
            if (existing) {
              return prev.map((message) =>
                message.id === assistantId
                  ? { ...message, text: message.text || fallback }
                  : message,
              );
            }
            return [
              ...prev,
              { id: assistantId, role: "assistant", text: fallback },
            ];
          });
        }
        if (mutated) {
          router.refresh();
          window.dispatchEvent(new Event("studiolo-agent-mutated"));
        }
        setHappy(true);
        window.setTimeout(() => setHappy(false), 1600);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: "Bloub couldn't reply. Check your connection and try again.",
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    [context, messages, router, sending, testingOverride],
  );

  const undo = useCallback(
    async (messageId: string) => {
      const target = messages.find((message) => message.id === messageId);
      if (!target?.undoToken) return;
      const response = await fetch("/api/agent/undo", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: target.undoToken }),
      });
      if (!response.ok) return;
      setMessages((prev) =>
        prev.map((message) =>
          message.id === messageId
            ? { ...message, undoState: "undone" }
            : message,
        ),
      );
      router.refresh();
      window.dispatchEvent(new Event("studiolo-agent-mutated"));
    },
    [messages, router],
  );

  const confirm = useCallback(
    async (messageId: string) => {
      const target = messages.find((message) => message.id === messageId);
      if (!target?.confirm) return;
      const response = await fetch("/api/agent/confirm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: target.confirm.token }),
      });
      const json = (await response.json()) as { ok?: boolean; summary?: string };
      setMessages((prev) =>
        prev.map((message) =>
          message.id === messageId
            ? {
                ...message,
                text: json.summary ?? message.text,
                confirm: {
                  ...message.confirm!,
                  state: json.ok ? "confirmed" : "failed",
                },
              }
            : message,
        ),
      );
      if (json.ok) {
        router.refresh();
        window.dispatchEvent(new Event("studiolo-agent-mutated"));
      }
    },
    [messages, router],
  );

  const unreadHint = pendingConfirm || Boolean(siteMeta.unread);
  const presence = resolveBloubPresence({
    sending,
    happy,
    unreadHint,
    composerFocused,
    composerTyping: draft.trim().length > 0,
    sheetPop,
  });

  const value: AgentContextValue = {
    open,
    setOpen,
    toggle: () => setOpen(!open),
    messages,
    sending,
    bloubState: presence.state,
    bloubExpression: presence.expression,
    composerFocused,
    setComposerFocused,
    sheetPop,
    prefs,
    setPrefs,
    customiserOpen,
    setCustomiserOpen,
    draft,
    setDraft,
    send,
    undo,
    confirm,
    context,
    unreadHint,
    limitOpen,
    setLimitOpen,
    testingOverride,
    enableTestingOverride: () => {
      writeTestingOverride();
    },
  };

  return <AgentContext.Provider value={value}>{children}</AgentContext.Provider>;
}

export function useAgent() {
  const ctx = useContext(AgentContext);
  if (!ctx) throw new Error("useAgent must be used within AgentProvider");
  return ctx;
}

export function useOptionalAgent() {
  return useContext(AgentContext);
}

export type { ShapeId };
