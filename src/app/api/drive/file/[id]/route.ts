import { NextRequest, NextResponse } from "next/server";
import { getDriveFileMedia, isDriveConfigured, trashDriveFile } from "@/lib/googleDrive";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isDriveConfigured()) {
      return NextResponse.json(
        { error: "구글 드라이브가 아직 연결되지 않았습니다." },
        { status: 503 }
      );
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "파일 ID가 필요합니다." }, { status: 400 });
    }

    const media = await getDriveFileMedia(id);
    const body = new Uint8Array(media.buffer);

    return new NextResponse(body, {
      status: 200,
      headers: {
        "Content-Type": media.mimeType,
        "Cache-Control": "public, max-age=86400, immutable",
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(media.name)}`,
      },
    });
  } catch (err) {
    console.error("[/api/drive/file error]", err);
    return NextResponse.json(
      { error: "파일을 불러올 수 없습니다." },
      { status: 404 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    if (!isDriveConfigured()) {
      return NextResponse.json({ success: true, skipped: true });
    }

    const { id } = await context.params;
    if (!id) {
      return NextResponse.json({ error: "파일 ID가 필요합니다." }, { status: 400 });
    }

    await trashDriveFile(id);
    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("[/api/drive/file DELETE error]", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
