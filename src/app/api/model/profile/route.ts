import { NextRequest, NextResponse } from "next/server";
import { PARTNER_COOKIE, readPartner } from "@/lib/partner-session";
import { getSessionRole } from "@/lib/staff-session";
import { ensureReady, getDb as getDbSvc, getStorage, getMediaUrl, doc, DB_ID, MEDIA_BUCKET } from "@/lib/appwrite";
import { InputFile } from "node-appwrite/file";
import { ID } from "node-appwrite";

export async function POST(req: NextRequest) {
  await ensureReady();
  try {
    const formData = await req.formData();
    const modelId = formData.get("modelId") as string;
    // a partner edits their own record and no other; staff may edit any
    const partner = await readPartner(req.cookies.get(PARTNER_COOKIE)?.value);
    if (!getSessionRole(req.headers.get("cookie") || undefined) && !(partner?.k === "model" && partner.i === modelId)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const name = formData.get("name") as string;
    const instagram = formData.get("instagram") as string;
    const bio = formData.get("bio") as string;

    const data: Record<string, any> = {};
    if (name) data.name = name;
    if (instagram) data.instagram = instagram;
    if (bio) data.bio = bio;

    // Upload profile photo if provided
    const photo = formData.get("photo") as File | null;
    if (photo && photo.size > 0) {
      const storage = getStorage();
      const fileName = `model-profile-${modelId}-${Date.now()}.${photo.name.split('.').pop()}`;
      const buffer = Buffer.from(await photo.arrayBuffer());
      const file = InputFile.fromBuffer(buffer, fileName);
      const res = await storage.createFile({
        bucketId: MEDIA_BUCKET,
        fileId: ID.unique(),
        file,
      });
      data.profile_photo = getMediaUrl(res.$id);
    }

    if (Object.keys(data).length > 0) {
      await getDbSvc().updateDocument({
        databaseId: DB_ID,
        collectionId: "models",
        documentId: modelId,
        data,
      });
    }

    const updated = await getDbSvc().getDocument({
      databaseId: DB_ID,
      collectionId: "models",
      documentId: modelId,
    });

    return NextResponse.json(doc(updated));
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
