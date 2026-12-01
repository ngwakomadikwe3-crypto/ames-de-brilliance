import { NextRequest, NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { deleteActivity, listActivity, readActivity, writeActivity } from '@/lib/account-activity-store';
import { staffLevel, listingFailure } from '@/lib/jeweller-access';
import { privateHeaders, checkChatOrigin, readChatJson, ChatError } from '@/lib/chat-security';
import { availableStones, jewelleryStoneInput, type JewelleryStone } from '@/lib/jewellery-stones';

// The gemstones the house has available to make jewellery with. Everyone reads the available lots; staff also see
// hidden and sold-out lots (?all=1) and post, edit, hide or remove them.
type Lot = Omit<JewelleryStone, 'id' | 'updatedAt'>;

async function allLots() {
  const out: JewelleryStone[] = [];
  let cursor: string | undefined;
  do {
    const page = await listActivity<Lot>('jewellery-stone', { owner: 'house' }, 100, cursor);
    out.push(...page.records.map(r => ({ ...r.data, id: r.id, updatedAt: r.createdAt })));
    cursor = page.next ?? undefined;
  } while (cursor && out.length < 1000);
  return out;
}
const requireStaff = (req: NextRequest) => { if (!staffLevel(req)) throw new ChatError(403, 'Staff access required.'); };

export async function GET(req: NextRequest) {
  try {
    const staff = !!staffLevel(req), all = await allLots();
    const stones = staff && req.nextUrl.searchParams.get('all') === '1' ? all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) : availableStones(all);
    return NextResponse.json({ stones, staff }, { headers: privateHeaders });
  } catch (e) { return listingFailure(e); }
}

/** Post a lot, or update one (with its id). */
export async function POST(req: NextRequest) {
  try {
    checkChatOrigin(req); requireStaff(req);
    const body = await readChatJson(req);
    const id = z.object({ id: z.uuid().optional() }).parse(body).id;
    const data = jewelleryStoneInput.parse(body);
    if (id) {
      const existing = await readActivity<Lot>(id);
      if (existing?.kind !== 'jewellery-stone') throw new ChatError(404, 'That gemstone post no longer exists.');
    }
    const record = await writeActivity({ id: id ?? randomUUID(), kind: 'jewellery-stone', owner: 'house', subject: data.gemstone || 'other', status: data.visible ? 'published' : 'hidden', createdAt: new Date().toISOString(), data }, !id);
    return NextResponse.json({ stone: { ...record.data, id: record.id, updatedAt: record.createdAt } }, { headers: privateHeaders });
  } catch (e) { return listingFailure(e); }
}

export async function DELETE(req: NextRequest) {
  try {
    checkChatOrigin(req); requireStaff(req);
    const id = z.uuid().parse(req.nextUrl.searchParams.get('id'));
    const existing = await readActivity(id);
    if (existing?.kind !== 'jewellery-stone') throw new ChatError(404, 'That gemstone post no longer exists.');
    await deleteActivity(id);
    return NextResponse.json({ deleted: id }, { headers: privateHeaders });
  } catch (e) { return listingFailure(e); }
}
