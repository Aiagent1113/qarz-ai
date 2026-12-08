import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { parseDebtWithAI } from "@/lib/ai-parser";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = checkRateLimit(`parse:${session.user.id}:${getClientIp(req)}`, 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "So'rovlar juda ko'p. Biroz kutib qayta urinib ko'ring." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }

  const body = await req.json().catch(() => ({}));
  const transcript = body?.transcript;
  if (!transcript || String(transcript).trim().length < 2) {
    return NextResponse.json(
      { error: "Ovozli matn bo'sh bo'lmasligi kerak" },
      { status: 400 }
    );
  }

  const parsed = await parseDebtWithAI(String(transcript));
  return NextResponse.json({ ok: true, parsed });
}
