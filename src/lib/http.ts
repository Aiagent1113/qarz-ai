export type SafeFetchResult<T> =
  | { ok: true; status: number; data: T }
  | { ok: false; status: number; error: string };

/**
 * Safely executes `fetch` and parses JSON without throwing on empty bodies or HTML error pages.
 */
export async function safeFetchJson<T = Record<string, unknown>>(
  input: RequestInfo | URL,
  init: RequestInit = {},
  fetchImpl: typeof fetch = fetch
): Promise<SafeFetchResult<T>> {
  let res: Response;
  try {
    res = await fetchImpl(input, init);
  } catch {
    return {
      ok: false,
      status: 0,
      error: "Tarmoqqa ulanib bo'lmadi. Internetni tekshiring.",
    };
  }

  let rawText = "";
  try {
    rawText = await res.text();
  } catch {
    return {
      ok: false,
      status: res.status,
      error: `Server javobini o'qib bo'lmadi (${res.status}).`,
    };
  }

  let parsed: unknown = null;
  if (rawText.trim().length > 0) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!res.ok) {
    const errObj =
      parsed && typeof parsed === "object" && "error" in parsed
        ? String((parsed as { error?: unknown }).error || "")
        : "";
    const fallback =
      res.status === 401
        ? "Sessiya tugagan. Qaytadan kiring."
        : res.status === 429
          ? "So'rovlar juda ko'p. Biroz kutib qayta urinib ko'ring."
          : `Server xatoligi (${res.status}). Qaytadan urinib ko'ring.`;
    return {
      ok: false,
      status: res.status,
      error: errObj || fallback,
    };
  }

  if (parsed === null) {
    return {
      ok: false,
      status: res.status,
      error: "Server noto'g'ri formatda javob qaytardi.",
    };
  }

  return {
    ok: true,
    status: res.status,
    data: parsed as T,
  };
}
