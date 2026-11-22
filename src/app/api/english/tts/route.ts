import { NextRequest, NextResponse } from "next/server";

function splitIntoChunks(text: string, maxLen = 175): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks: string[] = [];
  let remaining = clean;
  while (remaining.length > maxLen) {
    let splitAt = remaining.lastIndexOf(". ", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = remaining.lastIndexOf("? ", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = remaining.lastIndexOf("! ", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = remaining.lastIndexOf(", ", maxLen);
    if (splitAt < maxLen * 0.4) splitAt = remaining.lastIndexOf(" ", maxLen);
    if (splitAt <= 0) splitAt = maxLen;
    else splitAt += 1;

    chunks.push(remaining.slice(0, splitAt).trim());
    remaining = remaining.slice(splitAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function fetchMp3Chunk(chunk: string): Promise<ArrayBuffer> {
  const headers = {
    "User-Agent":
      "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    Accept: "audio/mpeg, audio/*;q=0.9, */*;q=0.8",
  };

  const urls = [
    `https://translate.google.com/translate_tts?ie=UTF-8&tl=en-US&client=tw-ob&q=${encodeURIComponent(chunk)}`,
    `https://dict.youdao.com/dictvoice?type=2&audio=${encodeURIComponent(chunk)}`,
  ];

  let lastErr = "TTS_FETCH_FAILED";
  for (const url of urls) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 10000);
      const res = await fetch(url, { headers, signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (buf.byteLength > 200) {
          return buf;
        }
      } else {
        lastErr = `HTTP_${res.status}`;
      }
    } catch (e) {
      lastErr = e instanceof Error ? e.message : String(e);
    }
  }
  throw new Error(lastErr);
}

export async function GET(req: NextRequest) {
  try {
    const rawText = req.nextUrl.searchParams.get("text") || "";
    const text = rawText.trim().slice(0, 500);
    if (!text) {
      return NextResponse.json({ error: "text parameter is required" }, { status: 400 });
    }

    const chunks = splitIntoChunks(text, 175);
    const buffers = await Promise.all(chunks.map((c) => fetchMp3Chunk(c)));

    const totalLen = buffers.reduce((sum, b) => sum + b.byteLength, 0);
    const merged = new Uint8Array(totalLen);
    let offset = 0;
    for (const buf of buffers) {
      merged.set(new Uint8Array(buf), offset);
      offset += buf.byteLength;
    }

    return new NextResponse(merged, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400, s-maxage=86400",
      },
    });
  } catch (err) {
    console.error("[/api/english/tts]", err);
    return NextResponse.json({ error: "음성을 불러오지 못했습니다." }, { status: 502 });
  }
}

