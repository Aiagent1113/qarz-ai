import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { listCustomerMyDebts } from "@/lib/services/debts";

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const data = await listCustomerMyDebts({
    id: session.user.id,
    phone: session.user.phone,
  });

  return NextResponse.json(data);
}
