/** Ask Studiolo server constants (prompt 17a). Model id and limits are not env vars. */

export const ASK_MODEL = "gemini-3.1-flash-lite";

export const ASK_DAILY_LIMIT = 20;
export const ASK_BURST_LIMIT = 6;
export const ASK_BURST_WINDOW_SECONDS = 60;

export const ASK_MAX_ACTIONS = 6;
export const ASK_MAX_PHOTOS = 4;
export const ASK_MAX_REQUEST_CHARS = 500;
export const ASK_PHOTO_MAX_BYTES = 8 * 1024 * 1024;
export const ASK_LOW_RES_EDGE = 512;

export const ASK_MAX_BODY_BYTES = 20 * 1024;
