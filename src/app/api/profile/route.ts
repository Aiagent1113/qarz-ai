import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { updateUserProfile } from "@/lib/services/cabinet";

export async function PATCH(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const res = await updateUserProfile({
    userId: session.user.id,
    fullName: body.fullName,
    language: body.language,
  });

  if (!res.ok) {
    return NextResponse.json({ error: res.error }, { status: res.status });
  }

  return NextResponse.json({
    ok: true,
    user: {
      id: res.user.id,
      fullName: res.user.fullName,
      phone: res.user.phone,
      language: res.user.language,
    },
  });
}
