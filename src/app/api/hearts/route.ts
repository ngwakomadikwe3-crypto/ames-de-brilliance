import { NextRequest, NextResponse } from 'next/server';
import { activityId, deleteActivity, listActivity, writeActivity } from '@/lib/account-activity-store';
import { chatFailure, consumeQuota, readChatJson, visitorResponse } from '@/lib/chat-security';
import { cleanHearts, countHearts } from '@/lib/hearts';

// How many devices have hearted each piece. One record a device, holding only piece codes under the app's anonymous
// visitor id (hashed), so hearting twice never counts twice and taking a heart back takes it off.
export async function GET() {
  try {
    const devices: string[][] = []; let cursor: string | undefined;
    do {
      const page = await listActivity<{ codes: string[] }>('hearts', {}, 100, cursor);
      devices.push(...page.records.map(r => cleanHearts(r.data.codes))); cursor = page.next ?? undefined;
    } while (cursor && devices.length < 5000);
    return NextResponse.json({ hearts: countHearts(devices) }, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=300, stale-while-revalidate=3600' } });
  } catch (e) { return chatFailure(e); }
}
export async function PUT(req: NextRequest) {
  try {
    return await visitorResponse(req, async visitor => {
      const codes = cleanHearts((await readChatJson(req)).codes), id = activityId('hearts', visitor);
      await consumeQuota(`hearts:${visitor}`, 20);
      if (codes.length) await writeActivity({ id, kind: 'hearts', owner: id, subject: 'device', status: 'active', createdAt: new Date().toISOString(), data: { codes } });
      else await deleteActivity(id).catch(() => {});
      return { ok: true };
    });
  } catch (e) { return chatFailure(e); }
}
