import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Demo 1234 kodi xavfsizlik sababli o'chirildi. Telegram botdan 5 xonali kod oling.",
    },
    { status: 410 }
  );
}
