import { NextRequest, NextResponse } from "next/server";
import { PASS_COOKIE, isOpenPath, readSiteInvite } from "./lib/site-invite";
import { PARTNER_COOKIE, readPartner, routeAccess } from "./lib/partner-session";

const SESSION_SECRET = process.env.SESSION_SECRET;
const PIECES = "2026-12-23b";   // the last rebuild of published pieces (the ring audit)

async function verifySession(token: string): Promise<boolean> {
  if (!SESSION_SECRET || SESSION_SECRET.length < 32) return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  try {
    const payload = parts[0];
    const signature = parts[1];

    // Decode base64url payload to string
    const payloadStr = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    const session = JSON.parse(payloadStr);
    if (typeof session.ts !== "number" || Date.now() - session.ts > 8 * 60 * 60 * 1000) {
      return false;
    }

    // Import secret as raw key
    const encoder = new TextEncoder();
    const keyData = encoder.encode(SESSION_SECRET);
    const cryptoKey = await crypto.subtle.importKey(
      "raw",
      keyData,
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );

    // Compute expected signature
    const sigBuffer = await crypto.subtle.sign("HMAC", cryptoKey, encoder.encode(payloadStr));
    // Convert to base64url
    const sigArray = new Uint8Array(sigBuffer);
    const expectedSig = btoa(String.fromCharCode(...sigArray))
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    return signature === expectedSig;
  } catch {
    return false;
  }
}

function getSessionCookie(request: NextRequest): string | undefined {
  const cookie = request.headers.get("cookie") || "";
  const match = cookie.split(";").find((c) => c.trim().startsWith("adb_session="));
  if (!match) return undefined;
  return match.trim().split("=").slice(1).join("=");
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // House of AMES is private, by invitation (src/lib/site-invite.ts). PUBLIC_SITE=1 opens it again; on a local dev
  // server it is open unless PRIVATE_SITE_DEV=1 (the tile captures and tests run against it).
  const privateSite = process.env.PUBLIC_SITE !== "1" && (process.env.NODE_ENV === "production" || process.env.PRIVATE_SITE_DEV === "1");
  if (privateSite) {
    if (pathname === "/invite") {
      const token = request.nextUrl.searchParams.get("t");
      const invite = await readSiteInvite(token);
      if (!invite) return NextResponse.redirect(new URL("/private?invite=invalid", request.url));
      const res = NextResponse.redirect(new URL("/", request.url));
      res.cookies.set(PASS_COOKIE, token!, { httpOnly: true, secure: true, sameSite: "lax", path: "/", expires: new Date(invite.e) });
      return res;
    }
    // the dashboard has its own staff sign-in (below)
    if (!isOpenPath(pathname) && !pathname.startsWith("/dashboard") && !pathname.startsWith("/api/site-invites")) {
      const pass = request.cookies.get(PASS_COOKIE)?.value;
      const staff = getSessionCookie(request);
      const allowed = (await readSiteInvite(pass)) !== null || (!!staff && (await verifySession(staff)));
      if (!allowed) {
        if (pathname.startsWith("/api/")) return NextResponse.json({ error: "House of AMES is private, by invitation." }, { status: 401 });
        return NextResponse.redirect(new URL("/private", request.url));
      }
    }
  }

  // The House is managing the collection while the jeweller studio is paused.
  if (pathname === "/jeweller" || pathname.startsWith("/jeweller/")) {
    return NextResponse.redirect(new URL("/app", request.url));
  }
  if (pathname === "/api/jeweller" || pathname.startsWith("/api/jeweller/")) {
    return NextResponse.json({ error: "Jeweller studio is paused." }, { status: 503 });
  }

  // Allow login page and auth API through
  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }

  // Protect dashboard and dashboard APIs
  // one table says who may call what (src/lib/partner-session.ts): invited guests, staff, or a partner for their own records
  const access = routeAccess(pathname, request.method, request.nextUrl.searchParams, await readPartner(request.cookies.get(PARTNER_COOKIE)?.value));
  const needsAuth = access === "staff";

  if (!needsAuth) {
    const res = NextResponse.next();
    // Rebuilt pieces keep their addresses, and a device keeps each picture and model for a day: the first page it opens
    // after a rebuild tells it, once, to fetch them afresh. Raise PIECES when published models or photographs change.
    const page = !pathname.startsWith("/api/") && !/\.[a-z0-9]+$/i.test(pathname) && request.headers.get("sec-fetch-dest") === "document";
    if (page && request.cookies.get("ames_pieces")?.value !== PIECES) {
      res.headers.set("Clear-Site-Data", '"cache"');
      res.cookies.set("ames_pieces", PIECES, { path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 60 * 60 * 24 * 365 });
    }
    return res;
  }

  const token = getSessionCookie(request);
  if (token && (await verifySession(token))) {
    return NextResponse.next();
  }

  // If it's an API route, return 401
  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Otherwise redirect to login
  return NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  // every page and API (the site is private), but not the built assets
  matcher: ["/((?!_next/static|_next/image).*)"],
};
