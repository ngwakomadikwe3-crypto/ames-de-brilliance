// A customer's reference photo for a made-to-order request (Dec 2026): a picture of any piece, from the internet or
// their own, uploaded when they ask for a price. Kept in the private jewellery-sources bucket (never public); the
// house opens it from the request through /api/requests/photo/<id>, which only signed-in staff can reach.
import { randomUUID } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { InputFile } from 'node-appwrite/file';
import { getStorage, JEWELRY_SOURCES_BUCKET } from '@/lib/appwrite';
import { checkChatOrigin, requireVisitor, consumeQuota, chatFailure } from '@/lib/chat-security';

const TYPES: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const PHOTO_MAX = 8 * 1024 * 1024;   // (not exported: a route file may export only its handlers and settings)

export async function POST(req: NextRequest) {
  try {
    checkChatOrigin(req);
    const visitor = requireVisitor(req);
    await consumeQuota(`photo:${visitor}`, 10);
    const form = await req.formData();
    const file = form.get('photo');
    if (!(file instanceof File) || !TYPES[file.type]) return NextResponse.json({ error: 'Please choose a JPEG, PNG or WebP picture.' }, { status: 400 });
    if (file.size > PHOTO_MAX) return NextResponse.json({ error: 'That picture is too large (8 MB at most).' }, { status: 413 });
    const id = 'photo-' + randomUUID();
    const bytes = Buffer.from(await file.arrayBuffer());
    await getStorage().createFile({ bucketId: JEWELRY_SOURCES_BUCKET, fileId: id, file: InputFile.fromBuffer(bytes, `${id}.${TYPES[file.type]}`) });
    return NextResponse.json({ photo: id }, { status: 201 });
  } catch (error) {
    return chatFailure(error);
  }
}
