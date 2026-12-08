import crypto from "crypto";
import { NextResponse } from "next/server";
import { processStaleConfirmations, runDailyDueReminders } from "@/lib/services/debts";

function isAuthorizedCron(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return process.env.NODE_ENV !== "production";
  const authHeader = req.headers.get("authorization") || "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(authHeader);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function GET(req: Request) {
  if (!isAuthorizedCron(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [remindersSent, staleWarningsSent] = await Promise.all([
    runDailyDueReminders(),
    processStaleConfirmations(),
  ]);

  return NextResponse.json({ ok: true, remindersSent, staleWarningsSent });
}
