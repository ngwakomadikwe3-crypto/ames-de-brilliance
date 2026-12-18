/** The account customers pay into, for the staff invoice message. Fill in every line from the bank's own letter.
 *  Until all of them are filled the message carries no account at all: never a placeholder a customer could act on. */
export const BANK_DETAILS = { bank: 'First National Bank Botswana', accountName: '', accountNumber: '', branch: '', swift: '' };

export function paymentLines(b: typeof BANK_DETAILS = BANK_DETAILS): string {
  return Object.values(b).every(v => v.trim())
    ? `Bank Details:\nBank: ${b.bank}\nAccount Name: ${b.accountName}\nAccount Number: ${b.accountNumber}\nBranch: ${b.branch}\nSWIFT: ${b.swift}\n\nPlease use your company name as reference.`
    : 'We will send you the payment details separately.';
}
