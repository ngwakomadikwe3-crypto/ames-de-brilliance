import { NextRequest, NextResponse } from 'next/server';
import { changeStoneRequest, stoneRequestView } from '@/lib/stone-requests';
import { sendDepositReceipt } from '@/lib/email';
import { staffLevel, listingFailure } from '@/lib/jeweller-access';
import { checkChatOrigin, readChatJson, privateHeaders, ChatError } from '@/lib/chat-security';
export const runtime = 'nodejs';
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    checkChatOrigin(req); if (!staffLevel(req)) throw new ChatError(403, 'Staff access required.');
    const input = await readChatJson(req), record = await changeStoneRequest((await params).id, input);
    // a deposit just recorded: the customer's receipt (the record is saved first; a failed email never loses it)
    const paid = (input as { depositReceived?: unknown }).depositReceived ? record.data.deposit?.received : undefined;
    if (paid) await sendDepositReceipt(record.data.buyerEmail, record.data.buyerName, record.data.ref, record.data.title, paid).catch(() => false);
    return NextResponse.json(stoneRequestView(record), { headers: privateHeaders });
  } catch (e) { return listingFailure(e); }
}
