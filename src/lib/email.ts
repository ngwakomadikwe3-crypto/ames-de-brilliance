import nodemailer from "nodemailer";

const SMTP_HOST = process.env.SMTP_HOST || "";
const SMTP_PORT = parseInt(process.env.SMTP_PORT || "587", 10);
const SMTP_USER = process.env.SMTP_USER || "";
const SMTP_PASS = process.env.SMTP_PASS || "";
const NOTIFY_TO = process.env.NOTIFY_EMAIL || SMTP_USER;
const NOTIFY_FROM = process.env.SMTP_FROM || SMTP_USER;

export interface SourcingRequestEmail {
  id: string;
  buyer_name: string;
  company: string;
  country: string;
  contact: string;
  type: string;
  shape: string;
  carat_min: string;
  carat_max: string;
  color: string;
  clarity: string;
  certification: string;
  notes: string;
  kp_licence?: string;
  kp_country?: string;
}

function buildSubject(req: SourcingRequestEmail): string {
  return `[AMES] New sourcing request — ${req.company || req.buyer_name} — ${req.shape} ${req.carat_min}\u2013${req.carat_max}ct`;
}

function buildBody(req: SourcingRequestEmail): string {
  const cert = req.certification === "None" ? "" : ` ${req.certification}`;
  const kp = req.kp_licence
    ? `\n\nKP Import Licence: ${req.kp_licence} (${req.kp_country})`
    : "";
  const decl = req.type === "rough" ? "\nDeclaration on file: Yes" : "";

  return `New sourcing request received.\n\n  Request: ${req.id}\n  Buyer:   ${req.buyer_name} (${req.company})\n  Country: ${req.country}\n  Contact: ${req.contact}\n  Type:    ${req.type}\n\nREQUIREMENT:\n  ${req.shape} ${req.carat_min}\u2013${req.carat_max}ct ${req.color} ${req.clarity}${cert}\n${kp}${decl}\n${req.notes ? `\nNOTES:\n  ${req.notes}\n` : ""}\nLog in to the dashboard to view, update status, or generate an offer.\nhttps://houseofames.com/dashboard`;
}

function transport() {
  if (!SMTP_HOST || !SMTP_USER) return null;
  return nodemailer.createTransport({ host: SMTP_HOST, port: SMTP_PORT, secure: SMTP_PORT === 465, auth: { user: SMTP_USER, pass: SMTP_PASS } });
}

/** Studio invite for a verified jeweller. Returns false when mail is not configured (staff then share the link). */
export async function sendJewellerInvite(to: string, businessName: string, url: string, expires: string): Promise<boolean> {
  const mail = transport(); if (!mail) return false;
  try {
    await mail.sendMail({ from: `"HOUSEofAMES" <${NOTIFY_FROM}>`, to, subject: 'Your HOUSEofAMES jeweller studio is ready',
      text: `Hello ${businessName},\n\nHOUSEofAMES has verified your business. Open this link to set up your jeweller studio, where you can upload CAD designs and have them converted to 3D. Each piece is reviewed and approved by HOUSEofAMES before it appears in the Boutique:\n\n${url}\n\nSign in (or create your HOUSEofAMES account) with this email address, ${to}, then accept the invite. The link works once and expires on ${expires.slice(0, 10)}.\n\nHOUSEofAMES` });
    return true;
  } catch (err: any) { console.error('[email] Invite failed:', err.message); return false; }
}

/** Tell staff a jeweller piece went live automatically, so it can be checked or withdrawn. */
/** The customer's private quote page, on the site that sent the email. */
export const quoteLink = (origin: string, id: string, key: string) => `${origin}/quote/${id}?k=${encodeURIComponent(key)}`;
const longDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Gaborone' });
const fmt = (p: { amount: number; currency: string }) => new Intl.NumberFormat('en-BW', { style: 'currency', currency: p.currency }).format(p.amount);
async function toCustomer(to: string, subject: string, text: string, what: string) {
  const mail = transport(); if (!mail) return false;
  try { await mail.sendMail({ from: `"HOUSEofAMES" <${NOTIFY_FROM}>`, to, replyTo: NOTIFY_TO, subject, text: text + '\n\nHOUSEofAMES' }); return true; }
  catch (err) { console.error(`[email] ${what} failed:`, (err as Error).message); return false; }
}
/** The customer's personal price for their piece, with the link to accept it. */
export const sendPriceOffer = (to: string, name: string, ref: string, title: string, price: { amount: number; currency: string }, offer: { leadTime: string; validUntil: string }, link: string) =>
  toCustomer(to, `Your price for your ${title} — ${ref}`,
    `Hello ${name},\n\nYour personal price for your ${title} is ready.\n\nPrice: ${fmt(price)}\nMade in: ${offer.leadTime}\nThis price holds until ${longDate(offer.validUntil)}.\n\nSee your piece and accept the price here:\n${link}\n\nOnce you accept, a 20% deposit secures it and the rest is due when your piece is ready. Reply to this email with any question.`, 'Price offer');
/** Accepted: the deposit and how to pay. */
export const sendDepositInstructions = (to: string, name: string, ref: string, title: string, line: string, howToPay: string | null, link: string) =>
  toCustomer(to, `Deposit for your ${title} — ${ref}`,
    `Hello ${name},\n\nThank you for accepting your price. ${line} secures your ${title}.\n\n`
      + (howToPay ? `How to pay:\n${howToPay}\n\nPlease use ${ref} as the payment reference.` : `AMES will email you how to pay within one working day.`)
      + `\n\nFollow your piece here: ${link}`, 'Deposit instructions');
/** The deposit has arrived: the customer's receipt. */
export const sendDepositReceipt = (to: string, name: string, ref: string, title: string, paid: { amount: number; currency: string; reference: string }, link: string) =>
  toCustomer(to, `Deposit received — ${ref}`,
    `Hello ${name},\n\nWe have received your deposit of ${fmt(paid)} for your ${title} (reference ${ref}; payment ${paid.reference}).\n\nYour piece is secured and goes into production. Follow it here: ${link}`, 'Deposit receipt');
/** Making the piece: in production, ready, delivered. */
export const sendStageUpdate = (to: string, name: string, ref: string, title: string, stage: string, link: string) =>
  toCustomer(to, `${stage}: your ${title} — ${ref}`, `Hello ${name},\n\nYour ${title}: ${stage.toLowerCase()}.\n\nFollow your piece here: ${link}`, 'Stage update');
/** A gentle reminder, once: a price waiting to be accepted, or a deposit not yet paid. */
export const sendFollowUp = (to: string, name: string, ref: string, title: string, kind: 'quote' | 'deposit', link: string) =>
  toCustomer(to, kind === 'quote' ? `Your ${title} is waiting for you — ${ref}` : `Securing your ${title} — ${ref}`,
    kind === 'quote'
      ? `Hello ${name},\n\nYour personal price for your ${title} is still waiting for you. If you would like anything changed (metal, stone, size or budget), simply reply and we will adjust it.\n\nYour quote: ${link}`
      : `Hello ${name},\n\nThank you again for choosing your ${title}. Your deposit has not reached us yet; once it does, your piece goes into production. The payment details are on your quote: ${link}\n\nIf you have already paid, reply with your payment reference and we will match it.`, 'Follow-up');

/** Tell the house a buyer asked to buy a Catalogue Room stone. */
export async function sendStoneRequestNotice(ref: string, title: string, buyer: string, email: string, label = 'Request to buy', details = ''): Promise<boolean> {
  const mail = transport(); if (!mail) return false;
  try {
    await mail.sendMail({ from: `"HOUSEofAMES" <${NOTIFY_FROM}>`, to: NOTIFY_TO, replyTo: email, subject: `[HOUSEofAMES] ${label} ${ref}`,
      text: `${label}: ${buyer} (${email}) — ${ref} — ${title}.${details ? `\n\n${details}` : ''}\n\nReply from the Purchase desk: https://houseofames.com/dashboard/purchases` });
    return true;
  } catch (err: any) { console.error('[email] Stone request notice failed:', err.message); return false; }
}

/** A professional buyer's stone trade enquiry from /trade (stored on the Purchase desk before this is sent). */
export async function sendTradeEnquiryNotice(ref: string, interest: string, buyer: string, company: string, email: string, message: string): Promise<boolean> {
  const mail = transport(); if (!mail) return false;
  try {
    await mail.sendMail({ from: `"AMES DE BRILLIANTE" <${NOTIFY_FROM}>`, to: NOTIFY_TO, replyTo: email, subject: `[AMES DE BRILLIANTE] Stone trade enquiry ${ref} · ${interest}`,
      text: `Stone trade enquiry ${ref}\n\nName: ${buyer}\nCompany: ${company}\nEmail: ${email}\nInterest: ${interest}\n\n${message}\n\nReview on the Purchase desk: https://houseofames.com/dashboard/purchases` });
    return true;
  } catch (err: any) { console.error('[email] Trade enquiry notice failed:', err.message); return false; }
}

/** Tell the Owner a converted piece is waiting for approval (posted by staff or a jeweller). */
export async function sendApprovalRequest(listingId: string, name: string, category: string): Promise<boolean> {
  const mail = transport(); if (!mail) return false;
  try {
    await mail.sendMail({ from: `"HOUSEofAMES" <${NOTIFY_FROM}>`, to: NOTIFY_TO, subject: `[HOUSEofAMES] Waiting for your approval: ${name}`,
      text: `"${name}" (${category}) has been converted to 3D and is waiting for your approval before it appears in the Boutique.\n\nReview and approve: https://houseofames.com/dashboard/listings` });
    return true;
  } catch (err: any) { console.error('[email] Approval request failed:', err.message); return false; }
}

export async function sendSourcingNotification(req: SourcingRequestEmail): Promise<boolean> {
  if (!SMTP_HOST || !SMTP_USER) {
    console.log("[email] SMTP not configured, skipping notification for", req.id);
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });

    await transporter.sendMail({
      from: `"HOUSEofAMES" <${NOTIFY_FROM}>`,
      to: NOTIFY_TO,
      subject: buildSubject(req),
      text: buildBody(req),
    });

    console.log("[email] Notification sent for", req.id);
    return true;
  } catch (err: any) {
    console.error("[email] Failed to send notification:", err.message);
    return false;
  }
}

export async function sendMakerQuoteNotice(ref:string,maker:string){
  const mail=transport();
  if(mail) await mail.sendMail({from:NOTIFY_FROM,to:NOTIFY_TO,subject:'Manufacturer quote received · '+ref,
    text:maker+' submitted a cost for '+ref+'. Review the dealer cost and add your markup at https://houseofames.com/dashboard/purchases'}).catch(()=>false);
}
