import { NextRequest, NextResponse } from 'next/server';
import { ChatError, consumeQuota } from './chat-security';

/** Codes cannot be guessed at speed: ten tries a minute from one place, and ten a minute at one account. If the counter
 *  itself cannot be reached, sign-in still works, slowed down. */
export async function limitSignIn(req: NextRequest, account: string): Promise<NextResponse | null> {
  const from = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  try { await consumeQuota(`sign-in-from:${from}`, 10); await consumeQuota(`sign-in-to:${account}`, 10); return null; }
  catch (error) {
    if (error instanceof ChatError && error.status === 429) return NextResponse.json({ error: 'Too many tries. Please wait a minute.' }, { status: 429 });
    await new Promise(r => setTimeout(r, 600));
    return null;
  }
}
