import { describe, expect, it } from "vite-plus/test";

import { toPublicSession } from "./public-session";

describe(toPublicSession, () => {
  it("returns only client-safe user fields", () => {
    const internalSession = {
      session: {
        createdAt: new Date("2026-09-15T00:00:00.000Z"),
        id: "session_1",
        ipAddress: "203.0.113.10",
        token: "private-session-token",
        userAgent: "test-agent",
      },
      user: {
        email: "admin@patche.mx",
        emailVerified: true,
        id: "user_1",
        name: "Admin",
        role: "admin",
      },
    };

    const result = toPublicSession(internalSession);

    expect(result).toStrictEqual({
      user: {
        email: "admin@patche.mx",
        id: "user_1",
        name: "Admin",
        role: "admin",
      },
    });
    expect(JSON.stringify(result)).not.toContain("private-session-token");
    expect(JSON.stringify(result)).not.toContain("203.0.113.10");
  });

  it("uses the default user role when the internal role is absent", () => {
    expect(
      toPublicSession({
        user: {
          email: "customer@patche.mx",
          id: "user_2",
          name: "Customer",
          role: null,
        },
      })
    ).toStrictEqual({
      user: {
        email: "customer@patche.mx",
        id: "user_2",
        name: "Customer",
        role: "user",
      },
    });
  });
});
