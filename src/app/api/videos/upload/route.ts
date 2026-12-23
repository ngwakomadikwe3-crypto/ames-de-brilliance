import { NextRequest, NextResponse } from "next/server";
import { jewelryOwnerGuard } from "@/lib/jewelry-auth";
import { checkChatOrigin } from "@/lib/chat-security";
import { PARTNER_COOKIE, readPartner } from "@/lib/partner-session";
import { getStorage, getMediaUrl, DB_ID, MEDIA_BUCKET } from "@/lib/appwrite";
import { ID } from "node-appwrite";
import { InputFile } from "node-appwrite/file";

export async function POST(req: NextRequest) {
  const model = (await readPartner(req.cookies.get(PARTNER_COOKIE)?.value))?.k === "model";   // a signed-in model adds their own videos; each waits for approval
  const denied = model ? null : jewelryOwnerGuard(req); if (denied) return denied;
  try {
    checkChatOrigin(req);
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];
    if (!allowedTypes.includes(file.type)) {
      return NextResponse.json(
        { error: "Only MP4, WebM, and MOV files are allowed" },
        { status: 400 }
      );
    }

    // Max 100MB
    if (file.size > 100 * 1024 * 1024) {
      return NextResponse.json(
        { error: "File too large (max 100MB)" },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const inputFile = InputFile.fromBuffer(buffer, `video_${Date.now()}_${safeName}`);
    const res = await getStorage().createFile({ bucketId: MEDIA_BUCKET, fileId: ID.unique(), file: inputFile });

    return NextResponse.json({
      url: getMediaUrl(res.$id),
      filename: res.$id,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
