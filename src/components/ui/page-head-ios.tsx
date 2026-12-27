"use client";

import type { ReactNode } from "react";
import { MobileIosLargeTitle } from "./mobile-ios-large-title";

export function PageHeadIos({
  title,
  action,
  className,
  compactTop = "top-16",
}: {
  title: ReactNode;
  action?: ReactNode;
  className?: string;
  compactTop?: string;
}) {
  return (
    <MobileIosLargeTitle
      title={title}
      action={action}
      className={className}
      compactTop={compactTop}
    />
  );
}