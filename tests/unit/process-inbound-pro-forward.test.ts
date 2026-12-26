import { beforeEach, describe, expect, it, vi } from "vitest";

const sendRoomEmailToClient = vi.fn();
const ownerInboxEmail = vi.fn();
const rateLimitHit = vi.fn();
const messageUpdates: { delivery_status?: string; email_message_id?: string }[] =
  [];

const linkRow = {
  id: "link-1",
  site_id: "site-1",
  name: "Linden Ceramics",
  client_email: "clara@example.com",
  reply_code: "abcd2345",
  project_label: null,
  token: "tokentokentokentok",
};

vi.mock("@/lib/email/resend-config", () => ({
  isResendConfigured: () => true,
}));

vi.mock("@/lib/env", () => ({
  getPublicEnv: () => ({ NEXT_PUBLIC_APP_URL: "http://localhost:3000" }),
}));

vi.mock("@/lib/email/room-email", () => ({
  ownerInboxEmail: (...args: unknown[]) => ownerInboxEmail(...args),
  sendRoomEmailToClient: (...args: unknown[]) => sendRoomEmailToClient(...args),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    rpc: (...args: unknown[]) => rateLimitHit(...args),
    from: (table: string) => {
      if (table === "client_links") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: linkRow }),
              }),
            }),
          }),
        };
      }
      if (table === "sites") {
        return {
          select: () => ({
            eq: () => ({
              is: () => ({
                not: () => ({
                  maybeSingle: async () => ({
                    data: {
                      id: "site-1",
                      name: "Studio A",
                      owner_id: "owner-1",
                      slug: "studio-a",
                    },
                  }),
                }),
              }),
            }),
          }),
        };
      }
      if (table === "domains") {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({ data: null }),
              }),
            }),
          }),
        };
      }
      if (table === "client_room_messages") {
        return {
          select: () => ({
            eq: (_col: string, val: unknown) => {
              if (val === "dupe@msg") {
                return {
                  maybeSingle: async () => ({ data: null }),
                };
              }
              return {
                not: () => ({
                  neq: () => ({
                    order: () => ({
                      limit: () => ({
                        maybeSingle: async () => ({
                          data: { email_message_id: "<prev@thread>" },
                        }),
                      }),
                    }),
                  }),
                }),
                maybeSingle: async () => ({ data: null }),
              };
            },
          }),
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: "msg-1" }, error: null }),
            }),
          }),
          update: (patch: { delivery_status?: string; email_message_id?: string }) => ({
            eq: async () => {
              messageUpdates.push(patch);
              return { error: null };
            },
          }),
        };
      }
      throw new Error(`unexpected table ${table}`);
    },
  }),
}));

describe("processInboundRoomEmail pro forward", () => {
  beforeEach(() => {
    sendRoomEmailToClient.mockReset();
    sendRoomEmailToClient.mockResolvedValue({
      ok: true,
      messageId: "<outbound@test>",
    });
    ownerInboxEmail.mockResolvedValue("pro@example.com");
    rateLimitHit.mockResolvedValue({ data: true });
    messageUpdates.length = 0;
    vi.resetModules();
  });

  it("forwards pro inbound email to the client via sendRoomEmailToClient", async () => {
    const { processInboundRoomEmail } = await import(
      "@/lib/client-rooms/process-inbound-email"
    );
    const result = await processInboundRoomEmail({
      to: ["linden-ceramics-abcd2345@reply.studiolo.page"],
      from: "Pro <pro@example.com>",
      text: "Quick update from my inbox",
      messageId: "<inbound@msg>",
      inReplyTo: null,
      headers: {},
    });
    expect(result).toBe("stored");
    expect(sendRoomEmailToClient).toHaveBeenCalledTimes(1);
    expect(sendRoomEmailToClient.mock.calls[0]?.[0]).toMatchObject({
      clientEmail: "clara@example.com",
      body: "Quick update from my inbox",
      replyCode: "abcd2345",
    });
    expect(messageUpdates.at(-1)).toMatchObject({
      delivery_status: "sent",
      email_message_id: "<outbound@test>",
    });
  });
});