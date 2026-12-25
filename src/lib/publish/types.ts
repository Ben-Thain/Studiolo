import type { FontFamily, GridBox } from "@/editor/types";
import type { CustomQuestion } from "@/lib/forms/custom-questions";

export type SnapshotAsset = {
  url: string;
  width: number | null;
  height: number | null;
  blurDataUrl: string | null;
};

export type SnapshotElement = {
  id: string;
  sectionId: string;
  type: "text" | "image" | "nav" | "form";
  name: string;
  sortOrder: number;
  content: Record<string, unknown>;
  desktop: (GridBox & { hidden: boolean }) | null;
  mobile: (GridBox & { hidden: boolean }) | null;
};

export type SnapshotSection = {
  id: string;
  name: string;
  sortOrder: number;
};

export type SnapshotPage = {
  id: string;
  title: string;
  path: string;
  inNav: boolean;
  isHome: boolean;
  sections: SnapshotSection[];
  elements: SnapshotElement[];
};

export type SiteSnapshot = {
  v: 1;
  siteId: string;
  slug: string;
  name: string;
  publishedAt: string;
  /** Draft revision this snapshot was built from. Absent on older publishes. */
  draftRevision?: number;
  seo: {
    title: string;
    description: string;
    ogImage?: SnapshotAsset;
    favicon?: SnapshotAsset;
  };
  pages: SnapshotPage[];
  siteWide: {
    sections: SnapshotSection[];
    elements: SnapshotElement[];
  };
  fonts: FontFamily[];
  formSettings?: {
    customQuestions: CustomQuestion[];
  };
};

export type ResolvedHost = {
  siteId: string;
  slug: string;
  passwordEnabled: boolean;
  gateVersion: number;
  canonicalHost: string | null;
};
