import { NextRequest, NextResponse } from "next/server";
import { unsubscribeToken } from "@/lib/emailPrefs";

// One-click unsubscribe (RFC 8058): mail apps POST here from the List-Unsubscribe
// header. A plain GET (someone opening the link) goes to the page with a button.

export async function POST(request: NextRequest) {
  const ok = await unsubscribeToken(request.nextUrl.searchParams.get("t") ?? undefined);
  return new NextResponse(ok ? "Unsubscribed." : "Unknown link.", { status: ok ? 200 : 404 });
}

export function GET(request: NextRequest) {
  const t = request.nextUrl.searchParams.get("t") ?? "";
  return NextResponse.redirect(new URL(`/email?t=${encodeURIComponent(t)}&a=unsubscribe`, request.nextUrl.origin), 303);
}
