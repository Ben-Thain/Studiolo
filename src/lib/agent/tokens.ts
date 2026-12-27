import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { getServerEnv } from "@/lib/env.server";

const TTL_MS = 30 * 60 * 1000;

type TokenBody = {
  kind: "confirm" | "undo";
  userId: string;
  exp: number;
  payload: unknown;
};

function secret(): string {
  try {
    return getServerEnv().SITE_GATE_SECRET || "studiolo-agent-dev-secret";
  } catch {
    return process.env.SITE_GATE_SECRET?.trim() || "studiolo-agent-dev-secret";
  }
}

function sign(body: string): string {
  return createHmac("sha256", secret()).update(body).digest("base64url");
}

export function sealAgentToken(
  kind: TokenBody["kind"],
  userId: string,
  payload: unknown,
): string {
  const body: TokenBody = {
    kind,
    userId,
    exp: Date.now() + TTL_MS,
    payload,
  };
  const encoded = Buffer.from(JSON.stringify(body), "utf8").toString(
    "base64url",
  );
  return `${encoded}.${sign(encoded)}`;
}

export function openAgentToken<T>(
  token: string,
  kind: TokenBody["kind"],
  userId: string,
): T | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = sign(encoded);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const body = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as TokenBody;
    if (body.kind !== kind || body.userId !== userId) return null;
    if (typeof body.exp !== "number" || body.exp < Date.now()) return null;
    return body.payload as T;
  } catch {
    return null;
  }
}
