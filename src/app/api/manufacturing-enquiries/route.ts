import {randomUUID} from 'node:crypto';
import {NextRequest,NextResponse} from 'next/server';
import {z} from 'zod';
import {checkChatOrigin} from '@/lib/chat-security';
import {listingFailure} from '@/lib/jeweller-access';
import {createStoneRequest} from '@/lib/stone-requests';
import {settingSchema} from '@/lib/supplier-pricing';
import {sendStoneRequestNotice} from '@/lib/email';
export async function POST(req:NextRequest){
  try{
    checkChatOrigin(req);
    const f=await req.formData();
    const q=z.object({name:z.string().trim().min(1).max(150),contact:z.email(),color:z.string().trim().min(1).max(150),
      shape:settingSchema,metal:z.string().max(100),notes:z.string().max(3500),country:z.string().max(150),consent:z.literal('on'),configuration:z.string().max(2000),
      title:z.string().trim().max(150).optional(),
      // a reference photo the customer sent from the chat (Dec 2026): its id in the private bucket, never a URL
      photo:z.string().regex(/^photo-[0-9a-f-]{36}$/).optional()}).parse(Object.fromEntries(f));
    const photoLine=q.photo?`\nCustomer's reference photo (staff sign-in): ${new URL(req.url).origin}/api/requests/photo/${q.photo}`:'';
    // What the request is for: the chosen style when there is one (a Women’s Gemstone wedding band), else the piece.
    const title=q.title||q.color;
    const id=randomUUID(),ref='AMES-'+id.slice(0,8).toUpperCase();
    await createStoneRequest({$id:'guest-'+id,name:q.name,email:q.contact},{enquiryType:'jewelry',stoneId:id,ref,title,carats:0,configuration:q.configuration},
      {stoneId:id,setting:q.shape,metal:q.metal,phone:'',message:q.notes+photoLine+'\nDelivery country: '+q.country});
    await sendStoneRequestNotice(ref,title,q.name,q.contact,'Jewelry enquiry',`Configuration: ${q.configuration||'as shown'}\n\n${q.notes}${photoLine}\nDelivery country: ${q.country}\n\nPrice it on the Purchases page: the customer is emailed their personal price and a link to accept it.`).catch(()=>false);   // stored first: a failed email never loses the request
    return NextResponse.json({id:ref},{status:201});
  }catch(e){return listingFailure(e)}
}
