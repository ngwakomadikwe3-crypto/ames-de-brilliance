// The customer's own quote, opened from the link in their email (/quote/<id>?k=<key>): their piece, their personal
// price, accepting it, the deposit and how to pay, and where their piece is. No sign-in: the private key is the access.
import { NextRequest, NextResponse } from 'next/server';
import { acceptOwnQuote, customerQuoteView, readOwnQuote } from '@/lib/stone-requests';
import { quoteLink, sendDepositInstructions, sendStoneRequestNotice } from '@/lib/email';
import { depositInstructions, depositLine, siteOrigin } from '@/lib/deposit';
import { checkChatOrigin, privateHeaders } from '@/lib/chat-security';
export const runtime = 'nodejs';
const key = (req: NextRequest) => req.nextUrl.searchParams.get('k') ?? '';
const notFound = () => NextResponse.json({ error: 'This quote link is not valid. Please use the link in your email.' }, { status: 404, headers: privateHeaders });

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try { return NextResponse.json(customerQuoteView(await readOwnQuote((await params).id, key(req)), depositInstructions(process.env)), { headers: privateHeaders }); }
  catch { return notFound(); }
}
/** Accept the price: the deposit becomes due; the customer is sent how to pay, the house is told. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let id = '';
  try { checkChatOrigin(req); id = (await params).id; await readOwnQuote(id, key(req)); } catch { return notFound(); }
  try {
    const before = (await readOwnQuote(id, key(req))).data.acceptedAt;
    const r = await acceptOwnQuote(id, key(req)), d = r.data, howToPay = depositInstructions(process.env);
    if (!before && d.deposit?.estimate) {
      const line = depositLine(d.deposit.estimate);
      await sendDepositInstructions(d.buyerEmail, d.buyerName, d.ref, d.title, line, howToPay, quoteLink(siteOrigin(req.url), r.id, d.accessKey!)).catch(() => false);
      await sendStoneRequestNotice(d.ref, d.title, d.buyerName, d.buyerEmail, 'Price accepted', `The customer accepted ${d.customerPrice!.currency} ${d.customerPrice!.amount.toFixed(2)}. Deposit due: ${line}. Record it on the Purchases page when it arrives.`).catch(() => false);
    }
    return NextResponse.json(customerQuoteView(r, howToPay), { headers: privateHeaders });
  } catch (e) { return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not accept' }, { status: 409, headers: privateHeaders }); }
}
