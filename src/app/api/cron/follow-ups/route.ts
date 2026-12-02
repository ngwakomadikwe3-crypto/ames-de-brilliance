// Daily follow-ups (vercel.json cron): a personal price not accepted after 3 days, a deposit not paid 3 days after
// accepting. One gentle email each, never repeated. Runs only with the CRON_SECRET Vercel sends as a bearer token.
import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { followUpsDue, markFollowUp } from '@/lib/stone-requests';
import { quoteLink, sendFollowUp } from '@/lib/email';
import { siteOrigin } from '@/lib/deposit';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET, given = Buffer.from(req.headers.get('authorization') ?? ''), want = Buffer.from(`Bearer ${secret}`);
  if (!secret) return NextResponse.json({ error: 'Follow-ups are not configured (CRON_SECRET).' }, { status: 503 });
  if (given.length !== want.length || !timingSafeEqual(given, want)) return NextResponse.json({ error: 'Not allowed' }, { status: 401 });
  const sent: string[] = [], failed: string[] = [];
  for (const { record, kind } of await followUpsDue()) {
    const d = record.data;
    if (!d.accessKey) continue;
    const ok = await sendFollowUp(d.buyerEmail, d.buyerName, d.ref, d.title, kind, quoteLink(siteOrigin(req.url), record.id, d.accessKey)).catch(() => false);
    if (ok) { await markFollowUp(record.id, kind); sent.push(`${d.ref} ${kind}`); } else failed.push(`${d.ref} ${kind}`);   // unsent: tried again tomorrow
  }
  return NextResponse.json({ sent, failed });
}
