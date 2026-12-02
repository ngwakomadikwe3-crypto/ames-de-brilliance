import {randomUUID} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {checkChatOrigin} from '@/lib/chat-security';
import {listingFailure} from '@/lib/jeweller-access';
import {createStoneRequest} from '@/lib/stone-requests';
import {settingSchema} from '@/lib/supplier-pricing';
import {sendDepositInstructions,sendStoneRequestNotice} from '@/lib/email';
import {DEPOSIT_PERCENT,depositInstructions,depositLine} from '@/lib/deposit';
export async function POST(req:NextRequest){
  try{
    checkChatOrigin(req);
    const f=await req.formData();
    const q=z.object({name:z.string().trim().min(1).max(150),contact:z.email(),color:z.string().trim().min(1).max(150),
      shape:settingSchema,metal:z.string().max(100),notes:z.string().max(3500),country:z.string().max(150),consent:z.literal('on'),configuration:z.string().max(2000),
      title:z.string().trim().max(150).optional(),
      // reserve with a deposit: the estimate the customer saw (20% of a shown price), if any; staff confirm the amount
      deposit:z.literal('on').optional(),depositAmount:z.coerce.number().positive().max(1e8).optional(),depositCurrency:z.string().regex(/^[A-Z]{3}$/).optional()}).parse(Object.fromEntries(f));
    // What the request is for: the chosen style when there is one (a Women’s Gemstone wedding band), else the piece.
    const title=q.title||q.color;
    const id=randomUUID(),ref='AMES-'+id.slice(0,8).toUpperCase();
    const estimate=q.deposit&&q.depositAmount&&q.depositCurrency?{amount:Math.ceil(q.depositAmount),currency:q.depositCurrency}:undefined;
    const deposit=q.deposit?{requestedAt:new Date().toISOString(),...(estimate?{estimate}:{})}:undefined;
    await createStoneRequest({$id:'guest-'+id,name:q.name,email:q.contact},{enquiryType:'jewelry',stoneId:id,ref,title,carats:0,configuration:q.configuration,...(deposit?{deposit}:{})},
      {stoneId:id,setting:q.shape,metal:q.metal,phone:'',message:q.notes+'\nDelivery country: '+q.country});
    const line=depositLine(estimate??null), howToPay=depositInstructions(process.env);
    await sendStoneRequestNotice(ref,title,q.name,q.contact,deposit?'Jewelry reservation (deposit)':'Jewelry enquiry',`${deposit?`RESERVED WITH A DEPOSIT: ${line}. Record the payment on the request when it arrives.\n\n`:''}Configuration: ${q.configuration||'as shown'}\n\n${q.notes}\nDelivery country: ${q.country}`).catch(()=>false);   // stored first: a failed email never loses the request
    if(deposit) await sendDepositInstructions(q.contact,q.name,ref,title,line,howToPay).catch(()=>false);
    return NextResponse.json({id:ref,...(deposit?{deposit:{percent:DEPOSIT_PERCENT,line,howToPay}}:{})},{status:201});
  }catch(e){return listingFailure(e)}
}
