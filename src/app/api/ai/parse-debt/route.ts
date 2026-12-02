import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { parseDebtWithAI } from "@/lib/ai-parser";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { transcript } = await req.json();
  if (!transcript || String(transcript).trim().length < 2) {
    return NextResponse.json(
      { error: "Ovozli matn bo'sh bo'lmasligi kerak" },
      { status: 400 }
    );
  }

  const parsed = await parseDebtWithAI(String(transcript));
  return NextResponse.json({ ok: true, parsed });
}
