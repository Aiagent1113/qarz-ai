import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const notificationId = body.id ? String(body.id) : null;

  await prisma.notification.updateMany({
    where: {
      userId: session.user.id,
      ...(notificationId ? { id: notificationId } : { isRead: false }),
    },
    data: { isRead: true },
  });

  return NextResponse.json({ ok: true });
}
