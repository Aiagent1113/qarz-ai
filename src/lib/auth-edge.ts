import type { SessionPayload } from "./auth-core";

const DEV_FALLBACK_SECRET = "qarz-ai-local-dev-secret-change-in-production";

function getEdgeSessionSecret(): string | null {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (process.env.NODE_ENV === "production") return null;
  return DEV_FALLBACK_SECRET;
}

function base64UrlToBytes(input: string): Uint8Array | null {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

/**
 * Verifies a signed session token in Edge Runtime (and Node) using Web Crypto HMAC-SHA256.
 */
export async function verifySessionEdge(
  token: string | undefined
): Promise<SessionPayload | null> {
  if (!token || !token.includes(".")) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;

  const secret = getEdgeSessionSecret();
  if (!secret) return null;

  const sigBytes = base64UrlToBytes(sig);
  const bodyBytes = base64UrlToBytes(body);
  if (!sigBytes || !bodyBytes) return null;

  try {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes.buffer as ArrayBuffer,
      enc.encode(body)
    );
    if (!valid) return null;

    const parsed = JSON.parse(new TextDecoder().decode(bodyBytes)) as SessionPayload;
    if (!parsed.userId || typeof parsed.exp !== "number" || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}
