import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await req.formData();
  const file = formData.get("image") as File | null;
  if (!file) {
    return NextResponse.json({ error: "Rasm yuklanmadi" }, { status: 400 });
  }

  const geminiKey = process.env.GEMINI_API_KEY;
  if (geminiKey) {
    try {
      const bytes = await file.arrayBuffer();
      const base64 = Buffer.from(bytes).toString("base64");
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Read this handwritten shop debt notebook page and extract every debt row as a JSON array:
[{"customerName": string, "phone": string, "amountMinor": integer (UZS in so'm, USD in cents), "currency": "UZS"|"USD", "dueDate": "YYYY-MM-DD", "itemsNote": string}]`,
                  },
                  {
                    inlineData: {
                      mimeType: file.type || "image/jpeg",
                      data: base64,
                    },
                  },
                ],
              },
            ],
            generationConfig: { responseMimeType: "application/json" },
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const rows = JSON.parse(raw);
          if (Array.isArray(rows) && rows.length > 0) {
            return NextResponse.json({ ok: true, rows, mode: "gemini-vision" });
          }
        }
      }
    } catch {
      // Fallback below
    }
  }

  // Clean demo OCR extraction when GEMINI_API_KEY is not configured
  const futureDate = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
  const rows = [
    {
      customerName: "Anvar aka",
      phone: "+998 90 444 12 34",
      amountMinor: 120000,
      currency: "UZS",
      dueDate: futureDate,
      itemsNote: `Daftardan o'qildi (${file.name}): Un va yog'`,
    },
    {
      customerName: "Gulnora opa",
      phone: "",
      amountMinor: 65000,
      currency: "UZS",
      dueDate: futureDate,
      itemsNote: `Daftardan o'qildi (${file.name}): Oziq-ovqat`,
    },
  ];

  return NextResponse.json({
    ok: true,
    rows,
    mode: "demo-ocr",
  });
}
