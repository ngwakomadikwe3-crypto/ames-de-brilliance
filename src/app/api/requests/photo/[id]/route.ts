// A customer's reference photo, for the house (Dec 2026). Under /api/requests, so only signed-in staff reach it
// (middleware); the file stays in the private jewellery-sources bucket.
import { NextRequest, NextResponse } from 'next/server';
import { getStorage, JEWELRY_SOURCES_BUCKET } from '@/lib/appwrite';

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^photo-[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const storage = getStorage();
    const meta = await storage.getFile({ bucketId: JEWELRY_SOURCES_BUCKET, fileId: id });
    const bytes = await storage.getFileView({ bucketId: JEWELRY_SOURCES_BUCKET, fileId: id });
    const type = ['image/jpeg', 'image/png', 'image/webp'].includes(meta.mimeType) ? meta.mimeType : 'application/octet-stream';
    return new NextResponse(bytes, { headers: { 'Content-Type': type, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' } });
  } catch { return NextResponse.json({ error: 'Not found' }, { status: 404 }); }
}
