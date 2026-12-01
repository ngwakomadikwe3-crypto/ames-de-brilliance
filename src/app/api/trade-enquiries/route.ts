// AMES DE BRILLIANTE stone trade enquiries from /trade: a professional buyer's name, company, email, stone interest
// and message, stored on the staff Purchase desk as a "Stone trade enquiry" (beside HOUSEofAMES jewelry enquiries),
// then emailed to the desk. The buyer is told it was received only once it is stored. Nothing here states inventory,
// prices, export eligibility or licence coverage: staff review every enquiry.
import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createStoneRequest } from '@/lib/stone-requests';
import { tradeEnquiryInput } from '@/lib/trade-enquiry';
import { sendTradeEnquiryNotice } from '@/lib/email';
import { listingFailure } from '@/lib/jeweller-access';
import { checkChatOrigin, readChatJson, privateHeaders } from '@/lib/chat-security';
export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    checkChatOrigin(req);
    const q = tradeEnquiryInput.parse(await readChatJson(req));
    const id = randomUUID(), ref = 'TRADE-' + id.slice(0, 8).toUpperCase();
    if (q.website) return NextResponse.json({ reference: ref }, { status: 201, headers: privateHeaders });   // the hidden field: a bot filled it in
    await createStoneRequest({ $id: 'trade-' + id, name: q.name, email: q.email },
      { enquiryType: 'trade', company: q.company, interest: q.interest, stoneId: id, ref, title: q.interest, carats: 0 },
      { stoneId: id, setting: 'loose', metal: '', phone: '', message: q.message });
    await sendTradeEnquiryNotice(ref, q.interest, q.name, q.company, q.email, q.message).catch(() => false);
    return NextResponse.json({ reference: ref }, { status: 201, headers: privateHeaders });
  } catch (e) { return listingFailure(e); }
}
