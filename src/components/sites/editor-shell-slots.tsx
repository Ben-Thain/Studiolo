"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export type EditorShellSlots = {
  toolbarLeftHost: HTMLElement | null;
  toolbarRightHost: HTMLElement | null;
  layersHost: HTMLElement | null;
  bindToolbarLeftRef: (node: HTMLElement | null) => void;
  bindToolbarRightRef: (node: HTMLElement | null) => void;
  bindLayersRef: (node: HTMLElement | null) => void;
  /** @deprecated use toolbarRightHost */
  addHost: HTMLElement | null;
  /** @deprecated use toolbarRightHost */
  statusHost: HTMLElement | null;
  bindAddRef: (node: HTMLElement | null) => void;
  bindStatusRef: (node: HTMLElement | null) => void;
};

const EditorShellSlotsContext = createContext<EditorShellSlots | null>(null);

export function EditorShellSlotsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [toolbarLeftHost, setToolbarLeftHost] = useState<HTMLElement | null>(
    null,
  );
  const [toolbarRightHost, setToolbarRightHost] = useState<HTMLElement | null>(
    null,
  );
  const [layersHost, setLayersHost] = useState<HTMLElement | null>(null);

  const bindToolbarLeftRef = useCallback((node: HTMLElement | null) => {
    setToolbarLeftHost(node);
  }, []);
  const bindToolbarRightRef = useCallback((node: HTMLElement | null) => {
    setToolbarRightHost(node);
  }, []);
  const bindLayersRef = useCallback((node: HTMLElement | null) => {
    setLayersHost(node);
  }, []);

  const value = useMemo(
    () => ({
      toolbarLeftHost,
      toolbarRightHost,
      layersHost,
      bindToolbarLeftRef,
      bindToolbarRightRef,
      bindLayersRef,
      addHost: toolbarRightHost,
      statusHost: toolbarRightHost,
      bindAddRef: bindToolbarRightRef,
      bindStatusRef: bindToolbarRightRef,
    }),
    [
      toolbarLeftHost,
      toolbarRightHost,
      layersHost,
      bindToolbarLeftRef,
      bindToolbarRightRef,
      bindLayersRef,
    ],
  );

  return (
    <EditorShellSlotsContext.Provider value={value}>
      {children}
    </EditorShellSlotsContext.Provider>
  );
}

export function useEditorShellSlots(): EditorShellSlots {
  const ctx = useContext(EditorShellSlotsContext);
  if (!ctx) {
    return {
      toolbarLeftHost: null,
      toolbarRightHost: null,
      layersHost: null,
      bindToolbarLeftRef: () => undefined,
      bindToolbarRightRef: () => undefined,
      bindLayersRef: () => undefined,
      addHost: null,
      statusHost: null,
      bindAddRef: () => undefined,
      bindStatusRef: () => undefined,
    };
  }
  return ctx;
}
