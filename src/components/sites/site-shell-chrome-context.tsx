"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { siteMobileTabBarInsetCss } from "@/lib/site-shell/mobile-chrome";

type SiteShellChromeContextValue = {
  tabBarVisible: boolean;
  tabBarInsetCss: string;
  setTabBarSuppressed: (key: string, suppressed: boolean) => void;
  mobileEditorHeaderHidden: boolean;
  setMobileEditorHeaderSuppressed: (key: string, suppressed: boolean) => void;
};

const SiteShellChromeContext =
  createContext<SiteShellChromeContextValue | null>(null);

export function SiteShellChromeProvider({ children }: { children: ReactNode }) {
  const [suppressed, setSuppressed] = useState(() => new Set<string>());
  const [headerSuppressed, setHeaderSuppressed] = useState(
    () => new Set<string>(),
  );

  const setTabBarSuppressed = useCallback((key: string, value: boolean) => {
    setSuppressed((prev) => {
      const next = new Set(prev);
      if (value) next.add(key);
      else next.delete(key);
      if (next.size === prev.size && [...next].every((k) => prev.has(k))) {
        return prev;
      }
      return next;
    });
  }, []);

  const setMobileEditorHeaderSuppressed = useCallback(
    (key: string, value: boolean) => {
      setHeaderSuppressed((prev) => {
        const next = new Set(prev);
        if (value) next.add(key);
        else next.delete(key);
        if (next.size === prev.size && [...next].every((k) => prev.has(k))) {
          return prev;
        }
        return next;
      });
    },
    [],
  );

  const tabBarVisible = suppressed.size === 0;
  const mobileEditorHeaderHidden = headerSuppressed.size > 0;
  const value = useMemo(
    () => ({
      tabBarVisible,
      tabBarInsetCss: siteMobileTabBarInsetCss(tabBarVisible),
      setTabBarSuppressed,
      mobileEditorHeaderHidden,
      setMobileEditorHeaderSuppressed,
    }),
    [
      setTabBarSuppressed,
      tabBarVisible,
      mobileEditorHeaderHidden,
      setMobileEditorHeaderSuppressed,
    ],
  );

  return (
    <SiteShellChromeContext.Provider value={value}>
      {children}
    </SiteShellChromeContext.Provider>
  );
}

export function useSiteShellChrome(): SiteShellChromeContextValue {
  const ctx = useContext(SiteShellChromeContext);
  if (!ctx) {
    return {
      tabBarVisible: true,
      tabBarInsetCss: siteMobileTabBarInsetCss(true),
      setTabBarSuppressed: () => undefined,
      mobileEditorHeaderHidden: false,
      setMobileEditorHeaderSuppressed: () => undefined,
    };
  }
  return ctx;
}

/** Hide the site bottom tab bar while `active` is true (mobile only). */
export function useSuppressSiteTabBar(key: string, active: boolean) {
  const { setTabBarSuppressed } = useSiteShellChrome();
  useEffect(() => {
    setTabBarSuppressed(key, active);
    return () => setTabBarSuppressed(key, false);
  }, [key, active, setTabBarSuppressed]);
}

export function useSuppressMobileEditorHeader(key: string, active: boolean) {
  const { setMobileEditorHeaderSuppressed } = useSiteShellChrome();
  useEffect(() => {
    setMobileEditorHeaderSuppressed(key, active);
    return () => setMobileEditorHeaderSuppressed(key, false);
  }, [key, active, setMobileEditorHeaderSuppressed]);
}