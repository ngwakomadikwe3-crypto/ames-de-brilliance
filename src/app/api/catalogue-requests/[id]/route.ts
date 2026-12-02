import { NextRequest, NextResponse } from 'next/server';
import { STAGES, changeStoneRequest, stoneRequestView } from '@/lib/stone-requests';
import { quoteLink, sendDepositReceipt, sendPriceOffer, sendStageUpdate } from '@/lib/email';
import { siteOrigin } from '@/lib/deposit';
import { staffLevel, listingFailure } from '@/lib/jeweller-access';
import { checkChatOrigin, readChatJson, privateHeaders, ChatError } from '@/lib/chat-security';
export const runtime = 'nodejs';
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    checkChatOrigin(req); if (!staffLevel(req)) throw new ChatError(403, 'Staff access required.');
    const input = await readChatJson(req) as { pricing?: unknown; depositReceived?: unknown; stage?: keyof typeof STAGES }, record = await changeStoneRequest((await params).id, input);
    // the customer hears of each step (the record is saved first; a failed email never loses it)
    const d = record.data, link = d.accessKey ? quoteLink(siteOrigin(req.url), record.id, d.accessKey) : '';
    if (link && input.pricing && d.customerPrice && d.offer) await sendPriceOffer(d.buyerEmail, d.buyerName, d.ref, d.title, d.customerPrice, d.offer, link).catch(() => false);
    if (input.depositReceived && d.deposit?.received) await sendDepositReceipt(d.buyerEmail, d.buyerName, d.ref, d.title, d.deposit.received, link).catch(() => false);
    if (input.stage && d.stage) await sendStageUpdate(d.buyerEmail, d.buyerName, d.ref, d.title, STAGES[d.stage], link).catch(() => false);
    return NextResponse.json(stoneRequestView(record), { headers: privateHeaders });
  } catch (e) { return listingFailure(e); }
}
