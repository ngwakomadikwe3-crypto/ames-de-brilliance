// Keeps the Appwrite project awake (vercel.json cron, daily). Appwrite's free plan pauses a project after a week
// without requests, and then the catalogue, the chat, sign-in and the photo uploads all fail with "project_paused"
// (Dec 2026 audit: 76 such errors on the live site between October and December). One small read a day is activity
// enough. No secret: /api/cron/ is open through the private-site gate, the read changes nothing and returns nothing
// private, and repeated calls within ten minutes reuse the last answer instead of calling Appwrite again.
import { NextResponse } from 'next/server';
import { DB_ID, getDb } from '@/lib/appwrite';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

let last: { at: number; ok: boolean; detail: string } | null = null;

export async function GET() {
  if (last && Date.now() - last.at < 10 * 60_000) return NextResponse.json({ ok: last.ok, detail: last.detail, cached: true }, { status: last.ok ? 200 : 503 });
  if (!process.env.APPWRITE_ENDPOINT || !process.env.APPWRITE_PROJECT_ID || !process.env.APPWRITE_API_KEY) {
    last = { at: Date.now(), ok: false, detail: 'Appwrite is not configured' };
  } else {
    try { await getDb().get({ databaseId: DB_ID }); last = { at: Date.now(), ok: true, detail: 'Appwrite answered' }; }
    catch (error) {
      const e = error as { code?: number; type?: string; message?: string } | undefined;
      // a paused project says so: the owner restores it once in the Appwrite console, and this keeps it awake after
      last = { at: Date.now(), ok: false, detail: e?.type === 'project_paused' ? 'Appwrite project is paused: restore it in the Appwrite console' : 'Appwrite did not answer' };
      console.error('[keep-alive]', e?.code, e?.type ?? e?.message);
    }
  }
  return NextResponse.json({ ok: last.ok, detail: last.detail }, { status: last.ok ? 200 : 503 });
}
