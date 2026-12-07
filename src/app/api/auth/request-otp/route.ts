import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Demo SMS kirish o'chirildi. Iltimos, Telegram bot orqali 5 xonali kod bilan kiring.",
    },
    { status: 410 }
  );
}
