import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/inbound/rooms/route";

describe("POST /api/inbound/rooms", () => {
  it("returns 401 without a valid signature", async () => {
    vi.stubEnv("INBOUND_WEBHOOK_SECRET", "whsec_test_secret_value_12345");
    const req = new Request("http://localhost/api/inbound/rooms", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        type: "email.received",
        data: { from: "a@b.com" },
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(401);
    vi.unstubAllEnvs();
  });
});
