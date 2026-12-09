import { NextRequest, NextResponse } from 'next/server';
import { createSiteInvite } from '@/lib/site-invite';

// Staff only (the middleware requires the dashboard session): a signed invite link for one guest.
export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({})) as { name?: unknown; days?: unknown };
  const name = typeof body.name === 'string' ? body.name : '';
  const days = typeof body.days === 'number' && Number.isFinite(body.days) ? body.days : 90;
  if (!name.trim()) return NextResponse.json({ error: 'Name the guest the invite is for.' }, { status: 400 });
  const token = await createSiteInvite(name, days);
  const origin = request.headers.get('x-forwarded-host') ? `https://${request.headers.get('x-forwarded-host')}` : request.nextUrl.origin;
  return NextResponse.json({ link: `${origin}/invite?t=${token}`, name: name.trim(), days });
}
