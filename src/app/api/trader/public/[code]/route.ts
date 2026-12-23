import { NextResponse } from "next/server";
import { ensureReady, getDb as getDbSvc, doc, DB_ID } from "@/lib/appwrite";
import { Query } from "node-appwrite";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  await ensureReady();
  try {
    const db = await getDbSvc();
    const traderRes = await db.listDocuments({
      databaseId: DB_ID,
      collectionId: "traders",
      queries: [Query.equal("portal_code", code), Query.limit(1)],
    });
    if (traderRes.documents.length === 0) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const t = traderRes.documents[0] as any;
    const safeTrader = {
      name: t.name,
      company: t.company,
      country: t.country,
      preferred: t.preferred || false,
    };

    const stoneRes = await db.listDocuments({
      databaseId: DB_ID,
      collectionId: "stones",
      queries: [
        Query.equal("trader_id", t.$id),
        Query.equal("status", "Available"),
      ],
    });

    return NextResponse.json({
      trader: safeTrader,
      stones: stoneRes.documents.map((s: any) => ({ id: s.$id, ref: s.ref, shape: s.shape, carat: s.carat, color: s.color, clarity: s.clarity, cut: s.cut, certification: s.certification, stone_type: s.stone_type, listing_category: s.listing_category, jewelry_type: s.jewelry_type, price: s.price, photo: s.photo, photos: s.photos })),
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
