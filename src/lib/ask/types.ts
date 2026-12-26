import type { Breakpoint } from "@/editor/types";
import type { AskAction } from "./schema";

export type AskView = Breakpoint;

export type AskSelection = {
  elementId: string;
} | null;

export type AskAttachment = {
  alias: string;
  assetId: string;
  mime: string;
  base64: string;
};

export type AskPageSection = {
  id: string;
  name: string;
  locked: boolean;
};

export type AskPageElement = {
  id: string;
  name: string;
  type: string;
  sectionId: string;
  locked: boolean;
  mentioned?: boolean;
  text?: string;
  alt?: string;
  asset?: string;
  hidden?: boolean;
  span?: number;
  rows?: number;
  fontSize?: number;
};

export type AskPage = {
  pageId: string;
  title: string;
  view: AskView;
  selection: string | null;
  sections: AskPageSection[];
  elements: AskPageElement[];
  assets: Record<string, string>;
};

export type ValidateContext = {
  page: AskPage;
  view: AskView;
  aliases: Map<string, string>;
  attachmentAssetIds: Map<string, string>;
};

export type ValidatedAction =
  { ok: true; action: AskAction } | { ok: false; reason: string };

export type AskErrorCode =
  | "auth"
  | "unavailable"
  | "limit"
  | "burst"
  | "badRequest"
  | "provider"
  | "photoTooLarge"
  | "tooManyPhotos";

export type AskStatusPayload = {
  available: boolean;
  used: number;
  limit: number;
};

export type AskSseEvent =
  | { event: "action"; action: AskAction }
  | { event: "ask"; question: string }
  | { event: "status"; used: number; limit: number }
  | { event: "error"; code: AskErrorCode }
  | { event: "done" };
