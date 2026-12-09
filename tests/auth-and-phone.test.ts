import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { normalizePhoneUz, maskPhone } from "../src/lib/phone";
import {
  encodeSession,
  decodeSession,
  extractBearerToken,
  shouldRefreshSession,
  canCancelDebt,
  canViewReports,
  canManageStaff,
  canResetDemo,
} from "../src/lib/auth-core";

describe("normalizePhoneUz", () => {
  it("normalizes spaced Uzbek numbers to E.164", () => {
    assert.equal(normalizePhoneUz("+998 90 123 45 67"), "+998901234567");
    assert.equal(normalizePhoneUz("90 123-45-67"), "+998901234567");
    assert.equal(normalizePhoneUz("998901234567"), "+998901234567");
    assert.equal(normalizePhoneUz("901234567"), "+998901234567");
  });

  it("supports valid international E.164 and rejects invalid numbers", () => {
    assert.equal(normalizePhoneUz("+7 999 123 45 67"), "+79991234567");
    assert.equal(normalizePhoneUz("+9989012345"), null);
    assert.equal(normalizePhoneUz("12345"), null);
    assert.equal(normalizePhoneUz(""), null);
    assert.equal(normalizePhoneUz("abc"), null);
  });

  it("masks phone safely for public views", () => {
    assert.equal(maskPhone("+998901234567"), "+998 90 *** ** 67");
  });
});

describe("auth-core session and RBAC", () => {
  it("encodes and decodes a valid session token", () => {
    const token = encodeSession({
      userId: "user_1",
      shopId: "shop_1",
      role: "seller",
    });
    const decoded = decodeSession(token);
    assert.ok(decoded);
    assert.equal(decoded.userId, "user_1");
    assert.equal(decoded.shopId, "shop_1");
    assert.equal(decoded.role, "seller");
  });

  it("rejects tampered and malformed tokens", () => {
    const token = encodeSession({
      userId: "user_1",
      shopId: "shop_1",
      role: "owner",
    });
    const [body, sig] = token.split(".");
    const tamperedSig = sig.slice(0, -1) + (sig.endsWith("a") ? "b" : "a");
    assert.equal(decodeSession(`${body}.${tamperedSig}`), null);
    assert.equal(decodeSession("invalid"), null);
    assert.equal(decodeSession(undefined), null);
  });

  it("encodes 180-day session tokens and identifies tokens needing sliding refresh", () => {
    const token = encodeSession({
      userId: "user_1",
      shopId: "shop_1",
      role: "seller",
    });
    const decoded = decodeSession(token);
    assert.ok(decoded);
    const remainingDays = (decoded.exp - Date.now()) / (1000 * 60 * 60 * 24);
    assert.ok(remainingDays > 170 && remainingDays <= 181);
    assert.equal(shouldRefreshSession(decoded), false);
    assert.equal(
      shouldRefreshSession({ ...decoded, exp: Date.now() + 1000 * 60 * 60 * 24 * 100 }),
      true
    );
  });

  it("grants seller report access while protecting owner-only actions", () => {
    assert.equal(canViewReports("seller"), true);
    assert.equal(canViewReports("manager"), true);
    assert.equal(canViewReports("owner"), true);
    assert.equal(canCancelDebt("seller"), false);
    assert.equal(canCancelDebt("manager"), true);
    assert.equal(canManageStaff("seller"), false);
    assert.equal(canResetDemo("seller"), false);
    assert.equal(canResetDemo("owner"), true);
  });

  it("extracts and decodes Bearer tokens for native mobile clients", () => {
    const token = encodeSession({
      userId: "mob_1",
      shopId: "shop_1",
      role: "owner",
    });
    assert.equal(extractBearerToken(`Bearer ${token}`), token);
    assert.equal(extractBearerToken(`bearer  ${token} `), token);
    assert.equal(extractBearerToken("Basic abc123"), undefined);
    assert.equal(extractBearerToken(null), undefined);

    const decoded = decodeSession(extractBearerToken(`Bearer ${token}`));
    assert.ok(decoded);
    assert.equal(decoded.userId, "mob_1");
  });
});
