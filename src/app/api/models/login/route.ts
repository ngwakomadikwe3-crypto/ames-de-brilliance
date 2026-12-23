import { NextRequest, NextResponse } from "next/server";
import { PARTNER_COOKIE, createPartner, partnerCookie } from "@/lib/partner-session";
import { limitSignIn } from "@/lib/sign-in-limit";
import { authenticateModel } from "@/lib/db";

export async function POST(request: NextRequest) {
  try {
    const { code, phone } = await request.json();
    if (typeof code !== "string" || !code || typeof phone !== "string" || !phone.trim()) return NextResponse.json({ error: "Please enter your phone number." }, { status: 400 });
    
    const wait = await limitSignIn(request, `model:${code}`); if (wait) return wait;
    const model = await authenticateModel(code, phone || "");
    if (!model) return NextResponse.json({ error: "That phone number does not match this link." }, { status: 401 });
    
    const res = NextResponse.json(model);
    res.cookies.set(PARTNER_COOKIE, await createPartner("model", code, String(model.id)), partnerCookie);
    return res;
  } catch (err: any) {
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}
