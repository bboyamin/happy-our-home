import { google } from "googleapis";
import { Readable } from "stream";

export function isDriveConfigured(): boolean {
  const hasFolder = Boolean(process.env.GOOGLE_DRIVE_FOLDER_ID);
  const hasServiceAccount = Boolean(
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY
  );
  const hasOAuth = Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      process.env.GOOGLE_REFRESH_TOKEN
  );
  return hasFolder && (hasServiceAccount || hasOAuth);
}

let cachedDriveClient: ReturnType<typeof google.drive> | null = null;
let cachedCredSignature = "";

function getDriveClient() {
  const credSig = [
    process.env.GOOGLE_CLIENT_ID || "",
    process.env.GOOGLE_CLIENT_SECRET || "",
    process.env.GOOGLE_REFRESH_TOKEN || "",
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || "",
  ].join("|");

  if (cachedDriveClient && cachedCredSignature === credSig) {
    return cachedDriveClient;
  }

  if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_REFRESH_TOKEN) {
    const oauth2Client = new google.auth.OAuth2(
      process.env.GOOGLE_CLIENT_ID,
      process.env.GOOGLE_CLIENT_SECRET
    );
    oauth2Client.setCredentials({
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
    });
    cachedDriveClient = google.drive({ version: "v3", auth: oauth2Client });
    cachedCredSignature = credSig;
    return cachedDriveClient;
  }

  const privateKey = (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: privateKey,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  cachedDriveClient = google.drive({ version: "v3", auth });
  cachedCredSignature = credSig;
  return cachedDriveClient;
}

export async function uploadFileToDrive(params: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
}): Promise<{ id: string; name: string; webViewLink?: string | null }> {
  const drive = getDriveClient();
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID!;

  const res = await drive.files.create({
    requestBody: {
      name: params.fileName,
      parents: [folderId],
    },
    media: {
      mimeType: params.mimeType,
      body: Readable.from(params.buffer),
    },
    fields: "id, name, webViewLink",
  });

  if (!res.data.id) {
    throw new Error("구글 드라이브 업로드에 실패했습니다.");
  }

  return {
    id: res.data.id,
    name: res.data.name || params.fileName,
    webViewLink: res.data.webViewLink,
  };
}

export async function getDriveFileMedia(fileId: string): Promise<{
  buffer: Buffer;
  mimeType: string;
  name: string;
}> {
  const drive = getDriveClient();

  const meta = await drive.files.get({
    fileId,
    fields: "name, mimeType",
  });

  const mediaRes = await drive.files.get(
    { fileId, alt: "media" },
    { responseType: "arraybuffer" }
  );

  return {
    buffer: Buffer.from(mediaRes.data as ArrayBuffer),
    mimeType: meta.data.mimeType || "application/octet-stream",
    name: meta.data.name || "file",
  };
}

export async function trashDriveFile(fileId: string): Promise<void> {
  const drive = getDriveClient();
  await drive.files.update({
    fileId,
    requestBody: { trashed: true },
  });
}
