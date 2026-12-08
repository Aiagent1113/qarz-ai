import { NextResponse, type NextRequest } from "next/server";
import { verifySessionEdge } from "./lib/auth-edge";

const COOKIE_NAME = "qarz_ai_session";

export async function middleware(req: NextRequest) {
  if (req.nextUrl.pathname === "/app/scan" || req.nextUrl.pathname.startsWith("/app/scan/")) {
    return NextResponse.next();
  }

  const token = req.cookies.get(COOKIE_NAME)?.value;
  const session = await verifySessionEdge(token);

  if (!session) {
    const loginUrl = new URL("/login", req.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app", "/app/:path*"],
};
