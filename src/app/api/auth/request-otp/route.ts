import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { phone } = await req.json();
  const clean = String(phone || "").replace(/\s+/g, "");
  if (clean.length < 9) {
    return NextResponse.json({ error: "Telefon raqam noto'g'ri" }, { status: 400 });
  }
  return NextResponse.json({
    ok: true,
    devOtp: "1234",
    message: "Tasdiqlash kodi yuborildi (demo kod: 1234)",
  });
}
