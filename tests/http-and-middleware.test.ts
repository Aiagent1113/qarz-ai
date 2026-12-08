import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { encodeSession } from "../src/lib/auth-core";
import { safeFetchJson } from "../src/lib/http";
import { verifySessionEdge } from "../src/lib/auth-edge";

describe("safeFetchJson", () => {
  it("handles HTTP 500 with empty body without throwing JSON parse error", async () => {
    const fakeFetch = async () => new Response("", { status: 500 });
    const res = await safeFetchJson("/api/auth/me", {}, fakeFetch as typeof fetch);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 500);
      assert.match(res.error, /500/);
    }
  });

  it("handles HTTP 502 with HTML body gracefully", async () => {
    const fakeFetch = async () =>
      new Response("<html><body>Bad Gateway</body></html>", {
        status: 502,
        headers: { "content-type": "text/html" },
      });
    const res = await safeFetchJson("/api/debts", {}, fakeFetch as typeof fetch);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 502);
      assert.ok(res.error.length > 0);
    }
  });

  it("extracts JSON error message on 4xx", async () => {
    const fakeFetch = async () =>
      new Response(JSON.stringify({ error: "Kod xato" }), {
        status: 400,
        headers: { "content-type": "application/json" },
      });
    const res = await safeFetchJson("/api/auth/verify-telegram-otp", {}, fakeFetch as typeof fetch);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 400);
      assert.equal(res.error, "Kod xato");
    }
  });

  it("returns typed data on 200 JSON response", async () => {
    const fakeFetch = async () =>
      new Response(JSON.stringify({ ok: true, count: 3 }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    const res = await safeFetchJson<{ ok: boolean; count: number }>(
      "/api/debts",
      {},
      fakeFetch as typeof fetch
    );
    assert.equal(res.ok, true);
    if (res.ok) {
      assert.equal(res.data.count, 3);
    }
  });

  it("handles network failure cleanly", async () => {
    const fakeFetch = async () => {
      throw new Error("ECONNREFUSED");
    };
    const res = await safeFetchJson("/api/auth/me", {}, fakeFetch as typeof fetch);
    assert.equal(res.ok, false);
    if (!res.ok) {
      assert.equal(res.status, 0);
      assert.match(res.error, /Tarmoq/i);
    }
  });
});

describe("verifySessionEdge", () => {
  it("accepts valid token encoded by auth-core and rejects tampered token", async () => {
    const token = encodeSession({
      userId: "u_edge_1",
      shopId: "s_1",
      role: "owner",
    });
    const payload = await verifySessionEdge(token);
    assert.ok(payload);
    assert.equal(payload.userId, "u_edge_1");
    assert.equal(payload.role, "owner");

    const [body, sig] = token.split(".");
    const tampered = `${body}.${sig.slice(0, -1)}${sig.endsWith("a") ? "b" : "a"}`;
    assert.equal(await verifySessionEdge(tampered), null);
    assert.equal(await verifySessionEdge(undefined), null);
  });
});
