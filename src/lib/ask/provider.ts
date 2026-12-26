import type { AskAttachment, AskPage } from "./types";

export type AskProviderInput = {
  systemPrompt: string;
  page: AskPage;
  request: string;
  attachments: AskAttachment[];
  signal?: AbortSignal;
  previous?: { request: string; options?: string[] };
};

export type AskProviderChunk = {
  text: string;
};

export interface AskProvider {
  stream(input: AskProviderInput): AsyncIterable<AskProviderChunk>;
}
