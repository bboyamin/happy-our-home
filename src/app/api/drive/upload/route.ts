import { NextRequest, NextResponse } from "next/server";
import { isDriveConfigured, uploadFileToDrive } from "@/lib/googleDrive";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "업로드할 파일이 없습니다." }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);
    const mimeType = file.type || "application/octet-stream";
    const safeName = `${Date.now()}_${file.name.replace(/[^\w.\-가-힣]/g, "_")}`;

    if (isDriveConfigured()) {
      const uploaded = await uploadFileToDrive({
        buffer,
        fileName: safeName,
        mimeType,
      });
      return NextResponse.json({
        success: true,
        storage: "google_drive",
        driveFileId: uploaded.id,
        fileName: file.name,
        mimeType,
        previewUrl: `/api/drive/file/${uploaded.id}`,
      });
    }

    // 구글 드라이브 환경변수 설정 전에도 앱 안에서 즉시 업로드·미리보기 테스트 가능
    if (buffer.byteLength > 4 * 1024 * 1024) {
      return NextResponse.json(
        {
          error:
            "구글 드라이브 연동 전 미리보기 모드에서는 4MB 이하 파일만 지원해요. 드라이브를 연결하면 대용량 파일도 저장됩니다.",
        },
        { status: 413 }
      );
    }
    const base64 = buffer.toString("base64");
    return NextResponse.json({
      success: true,
      storage: "local_preview",
      driveFileId: null,
      fileName: file.name,
      mimeType,
      previewUrl: `data:${mimeType};base64,${base64}`,
    });
  } catch (err) {
    console.error("[/api/drive/upload error]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "파일 업로드 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
