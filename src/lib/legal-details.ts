/** Who the customer is dealing with, for the Terms, Privacy and Our standards pages. Botswana's Electronic Communications
 *  and Transactions Act (s.33) asks an online seller to show its full contact details, e-mail included. Fill in the blank
 *  lines; each page shows a line only once it is filled, never a placeholder. */
export const LEGAL = {
  name: 'HOUSEofAMES',
  registeredName: '',        // as on the CIPA certificate
  registrationNumber: '',    // CIPA number (UIN)
  address: 'Gaborone, Botswana',   // the full street or plot address goes here
  email: '',                 // a mailbox that is read: customers and the regulator may write to it
  whatsapp: '+267 72 839 152',
  updated: '19 December 2026',
};
export const contactLines = (l: typeof LEGAL = LEGAL): string[] => [
  l.registeredName && l.registeredName !== l.name ? `${l.registeredName}, trading as ${l.name}` : l.name,
  l.registrationNumber && `Company registration: ${l.registrationNumber}`, l.address,
  l.email && `Email: ${l.email}`, `WhatsApp: ${l.whatsapp}`].filter(Boolean);
