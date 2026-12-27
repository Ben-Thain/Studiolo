export const BLOUB_COPY = {
  name: "Bloub",
  landmark: "Ask Bloub",
  placeholder: "Ask Bloub anything…",
  placeholderCompact: "Ask Bloub…",
  placeholderShort: "Ask Bloub...",
  send: "Send",
  close: "Close",
  undo: "Undo",
  undone: "Undone",
  preview: "Preview",
  publishLive: "Publish live",
  sendReply: "Send",
  edit: "Edit",
  palette: "Customise Bloub",
  thinking: "Working on it…",
  unavailable: "Bloub isn't available right now.",
  auth: "Sign in to talk to Bloub.",
  empty: "Ask me to edit a site, reply to a client, or jump anywhere in Studiolo.",
} as const;

export const BLOUB_DEFAULT_COLOR = "#F2992E";
export const BLOUB_DEFAULT_SHAPE = "circle";
export const BLOUB_STORAGE_KEY = "studiolo:bloub";

export const BLOUB_COLORS = [
  "#F2992E",
  "#3B93F0",
  "#E8483F",
  "#3ECF8E",
  "#8B5CF6",
] as const;

export const BLOUB_SHAPES = [
  "circle",
  "squircle",
  "pebble",
  "ghost",
  "cloud",
] as const;
