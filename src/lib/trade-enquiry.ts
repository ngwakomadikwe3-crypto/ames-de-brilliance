// What a professional buyer sends from /trade (tested in scripts/test-trade-enquiry.mjs).
import { z } from 'zod';

export const TRADE_INTERESTS = ['Rough diamonds', 'Semi-precious stones', 'Other enquiry'] as const;

export const tradeEnquiryInput = z.object({
  name: z.string().trim().min(1, 'Enter your name.').max(150),
  company: z.string().trim().min(1, 'Enter your company.').max(150),
  email: z.email('Enter a valid email address.').max(200),
  interest: z.enum(TRADE_INTERESTS, 'Choose the stones you are interested in.'),
  message: z.string().trim().min(1, 'Add a short message.').max(2000),
  /** hidden from people; a bot that fills it in is thanked and ignored */
  website: z.string().max(200).optional().default(''),
}).strict();
export type TradeEnquiryInput = z.infer<typeof tradeEnquiryInput>;
