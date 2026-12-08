import {withListingLock} from './jeweller-listing-store';
import {getProfile} from './jeweller-store';
import {effectiveProfileStatus} from './jeweller-profile';
// Catalogue Room buy requests: a signed-in buyer asks to buy a published stone; the house confirms
// price, KYC and payment offline and records the outcome on the Purchase desk.
import {retailQuote,settingSchema,supplierQuote} from './supplier-pricing';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { depositOn } from './deposit';
import { z } from 'zod';
import { activityId, readActivity, writeActivity, listActivity, type Activity } from './account-activity-store';
/** Which desk a request belongs to: a HOUSEofAMES jewelry enquiry (Boutique quotes, catalogue stones) or
    a stone trade enquiry (from the old trade page, now removed; kept so earlier ones still show). Older records without a type are jewelry enquiries. */
export type EnquiryType = 'jewelry' | 'trade';
export const enquiryLabel = (type?: EnquiryType) => type === 'trade' ? 'Stone trade enquiry' : 'Jewelry enquiry';
export type StoneRequestData = { enquiryType?: EnquiryType; company?: string; interest?: string; configuration?:string; makerId?:string; makerName?:string; makerCost?:{amount:number;currency:string;reference:string}; version: number; stoneId: string; ref: string; title: string; carats: number; buyerName: string; buyerEmail: string; phone: string; message: string; note: string; setting?:string; metal?:string;
  /** reserved with a deposit: what the customer saw (estimate, when priced) and, once paid, what staff recorded */
  deposit?:{requestedAt:string;estimate?:{amount:number;currency:string};received?:{amount:number;currency:string;reference:string;at:string}};
  /** the customer's private link to their quote (never shown to staff or in lists) */
  accessKey?:string;
  /** the personal price as sent: lead time, how long it holds, when it went; and when the customer accepted it */
  offer?:{leadTime:string;validUntil:string;sentAt:string};acceptedAt?:string;
  /** after the deposit: making the piece */
  stage?:'production'|'ready'|'delivered';
  /** follow-ups already sent, so each goes once */
  reminders?:{quote?:string;deposit?:string};
  supplierQuote?:z.infer<typeof supplierQuote>; customerPrice?:ReturnType<typeof retailQuote>;
  history: { action: string; at: string; by: 'buyer' | 'staff' }[] };
export type StoneRequestStatus = 'requested' | 'contacted' | 'closed';
export const requestInput = z.object({ stoneId: z.string().trim().min(1).max(64), configuration:z.string().trim().max(500).optional(), setting:settingSchema.default('loose'), metal:z.string().trim().max(40).default(''), phone: z.string().trim().max(40).default(''), message: z.string().trim().max(1000).default('') }).strict();
export async function createStoneRequest(user: { $id: string; name: string; email: string }, stone: { enquiryType?: EnquiryType; company?: string; interest?: string; configuration?:string; stoneId: string; ref: string; title: string; carats: number; deposit?: StoneRequestData['deposit'] }, input: z.infer<typeof requestInput>) {
  // One open request per buyer and stone: asking again updates it rather than adding another.
  const subject=input.configuration?activityId('stone-selection',JSON.stringify([stone.stoneId,input.setting,input.metal,input.configuration])):input.setting==='loose'?stone.stoneId:JSON.stringify([stone.stoneId,input.setting,input.metal]);
  const open = (await listActivity<StoneRequestData>('stone-request', { owner: user.$id, subject, status: ['requested', 'contacted'] }, 5)).records[0];
  const at = new Date().toISOString();
  if (open) return writeActivity({ ...open, data: { ...open.data, ...(stone.deposit && !open.data.deposit ? { deposit: stone.deposit } : {}), phone: input.phone || open.data.phone, message: input.message || open.data.message, version: open.data.version + 1, history: [...open.data.history, { action: 'asked_again', at, by: 'buyer' as const }].slice(-30) } });
  const record: Activity<StoneRequestData> = { id: activityId('stone-request', randomUUID()), kind: 'stone-request', owner: user.$id, subject, status: 'requested', createdAt: at,
    data: { version: 1, accessKey: newKey(), setting:input.setting,metal:input.metal,configuration:input.configuration,...stone, buyerName: user.name, buyerEmail: user.email, phone: input.phone, message: input.message, note: '', history: [{ action: 'requested', at, by: 'buyer' }] } };
  return writeActivity(record, true);
}
export const listStoneRequests = (owner?: string, cursor?: string) => listActivity<StoneRequestData>('stone-request', owner ? { owner } : {}, 50, cursor);
const newKey = () => randomBytes(18).toString('base64url');
export const STAGES = { production: 'In production', ready: 'Ready for collection or delivery', delivered: 'Delivered' } as const;
const changeInput = z.object({ version: z.number().int(), status: z.enum(['contacted', 'closed', 'requested']), makerId:z.uuid().optional(), pricing:supplierQuote.optional(), note: z.string().trim().max(600).default(''),
  /** sent with a price: what the customer is told about making it, and how long the price holds */
  offer:z.object({leadTime:z.string().trim().min(1).max(80),validUntil:z.iso.date()}).strict().optional(),
  stage:z.enum(['production','ready','delivered']).optional(),
  /** the deposit as paid: staff record it once, from the payment they received */
  depositReceived:z.object({amount:z.number().positive().max(1e8),currency:z.string().regex(/^[A-Z]{3}$/),reference:z.string().trim().min(1).max(120)}).strict().optional() }).strict();
export async function changeStoneRequest(id: string, input: unknown) {
  return withListingLock(id,async()=>{
  const v = changeInput.parse(input), record = await readActivity<StoneRequestData>(id);
  if (!record || record.kind !== 'stone-request') throw new Error('Request not found');
  if (record.data.version !== v.version) throw new Error('This request changed. Reload before continuing.');
  const at = new Date().toISOString();
  let assignment={};
  if(v.makerId){
    if(record.data.customerPrice || record.data.makerCost || record.status==='closed' || record.data.setting==='loose')throw Error('Assignment is unavailable for this request.');
    const profile=await getProfile(v.makerId);
    if(effectiveProfileStatus(profile)!=='verified' || !profile.portalUserId)throw Error('Select a verified manufacturer with studio access.');
    assignment={makerId:profile.id,makerName:profile.businessName};
  }
  if(v.pricing && record.data.makerId){
    const confirmed=record.data.makerCost;
    if(!confirmed || confirmed.amount!==v.pricing.makerCost || confirmed.currency!==v.pricing.currency || confirmed.reference!==v.pricing.makerRef)throw Error('Use the assigned manufacturer’s confirmed quote.');
  }
  const price=v.pricing?retailQuote(v.pricing,record.data.setting??'loose'):undefined;
  if(v.depositReceived && (!record.data.deposit || record.data.deposit.received))throw Error(record.data.deposit?'This deposit is already recorded.':'No deposit was requested.');
  if(price && record.data.enquiryType!=='trade' && !v.offer)throw Error('Add the lead time and how long the price holds before sending it.');
  if(price && record.data.acceptedAt)throw Error('The customer has accepted this price; it can no longer change.');
  if(v.stage && !record.data.deposit?.received)throw Error('Record the deposit before the piece goes into production.');
  const offer=price&&v.offer?{offer:{...v.offer,sentAt:at},accessKey:record.data.accessKey??newKey(),reminders:{...record.data.reminders,quote:undefined}}:{};
  const stage=v.stage?{stage:v.stage}:{};
  const deposit=v.depositReceived&&record.data.deposit?{deposit:{...record.data.deposit,received:{...v.depositReceived,at}}}:{};
  return writeActivity({ ...record, status: v.status, data: { ...record.data, ...assignment, ...(price?{supplierQuote:v.pricing,customerPrice:price}:{}), ...offer, ...deposit, ...stage, note: v.note || record.data.note, version: record.data.version + 1, history: [...record.data.history, { action: v.depositReceived ? 'deposit_received' : v.stage ? 'stage_'+v.stage : price ? 'price_sent' : v.status, at, by: 'staff' as const }].slice(-30) } });
  });
}

/** The customer's own link opens their quote: the request and its private key, compared in constant time. */
export async function readOwnQuote(id: string, key: string) {
  const record = await readActivity<StoneRequestData>(id).catch(() => null);
  const own = record?.kind === 'stone-request' ? record.data.accessKey : undefined;
  if (!record || !own || own.length !== key.length || !timingSafeEqual(Buffer.from(own), Buffer.from(key))) throw Error('Quote not found');
  return record;
}
/** What the customer sees on their quote page: never supplier costs, makers, staff notes or the key. */
export function customerQuoteView(r: Activity<StoneRequestData>, howToPay: string | null) {
  const d = r.data, expired = !!d.offer && !d.acceptedAt && d.offer.validUntil < new Date().toISOString().slice(0, 10);
  return { ref: d.ref, title: d.title, configuration: d.configuration ?? '', createdAt: r.createdAt, closed: r.status === 'closed',
    price: d.customerPrice && d.offer ? d.customerPrice : null, offer: d.offer ?? null, expired, acceptedAt: d.acceptedAt ?? null,
    deposit: d.deposit ? { due: d.deposit.estimate ?? null, received: d.deposit.received ? { amount: d.deposit.received.amount, currency: d.deposit.received.currency, at: d.deposit.received.at } : null } : null,
    howToPay: d.acceptedAt && !d.deposit?.received ? howToPay : null, stage: d.stage ?? null };
}
/** The customer accepts their price: the deposit becomes due (20% of that price, rounded up). Once only. */
export async function acceptOwnQuote(id: string, key: string) {
  return withListingLock(id, async () => {
    const r = await readOwnQuote(id, key), at = new Date().toISOString();
    if (r.status === 'closed') throw Error('This request is closed. Please contact AMES.');
    if (!r.data.customerPrice || !r.data.offer) throw Error('Your price is not ready yet.');
    if (r.data.acceptedAt) return r;
    if (r.data.offer.validUntil < at.slice(0, 10)) throw Error('This price has expired. Ask AMES for a new one.');
    const due = depositOn(r.data.customerPrice)!;
    return writeActivity({ ...r, status: 'contacted', data: { ...r.data, acceptedAt: at, deposit: { requestedAt: at, estimate: due }, version: r.data.version + 1,
      history: [...r.data.history, { action: 'accepted', at, by: 'buyer' as const }].slice(-30) } });
  });
}
/** Follow-ups: a price not accepted after 3 days, a deposit not paid 3 days after accepting. Each is sent once. */
export async function followUpsDue(now = new Date()) {
  const cutoff = new Date(now.getTime() - 3 * 864e5).toISOString(), today = now.toISOString().slice(0, 10), due: { record: Activity<StoneRequestData>; kind: 'quote' | 'deposit' }[] = [];
  for (let cursor: string | undefined, pages = 0; pages < 20; pages++) {
    const page = await listActivity<StoneRequestData>('stone-request', { status: ['requested', 'contacted'] }, 100, cursor);
    for (const r of page.records) {
      const d = r.data;
      if (d.offer && !d.acceptedAt && !d.reminders?.quote && d.offer.sentAt < cutoff && d.offer.validUntil >= today) due.push({ record: r, kind: 'quote' });
      else if (d.acceptedAt && d.deposit && !d.deposit.received && !d.reminders?.deposit && d.acceptedAt < cutoff) due.push({ record: r, kind: 'deposit' });
    }
    if (!page.next) break; cursor = page.next;
  }
  return due;
}
export async function markFollowUp(id: string, kind: 'quote' | 'deposit') {
  return withListingLock(id, async () => {
    const r = await readActivity<StoneRequestData>(id); if (!r) return null;
    return writeActivity({ ...r, data: { ...r.data, reminders: { ...r.data.reminders, [kind]: new Date().toISOString() }, version: r.data.version + 1 } });
  });
}
export function stoneRequestView(r:Activity<StoneRequestData>, staff=false){
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the key is taken out, never shown
  const {supplierQuote,note,makerId,makerName,makerCost,accessKey,...customer}=r.data;
  return {id:r.id,status:r.status as StoneRequestStatus,createdAt:r.createdAt,...customer,...(staff?{supplierQuote,note,makerId,makerName,makerCost}:{})};
}

export async function recordMakerCost(makerId:string,input:unknown){
  const q=z.object({id:z.uuid(),amount:z.number().positive().max(1e9),currency:supplierQuote.shape.currency,reference:z.string().trim().min(1).max(120)}).parse(input);
  return withListingLock(q.id,async()=>{
  const record=await readActivity<StoneRequestData>(q.id);
  if(!record || record.kind!=='stone-request' || record.data.makerId!==makerId || record.status==='closed' || record.data.customerPrice || record.data.makerCost)throw Error('Request unavailable');
  return writeActivity({...record,data:{...record.data,makerCost:{amount:q.amount,currency:q.currency,reference:q.reference},version:record.data.version+1}});
  });
}
