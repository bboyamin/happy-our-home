import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

async function callSolarRoleplay(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.SOLAR_API_KEY;
  if (!apiKey) {
    throw new Error("SOLAR_API_KEY가 설정되지 않았습니다.");
  }

  const preferred = process.env.SOLAR_MODEL || "solar-pro4";
  // 실시간 영어 롤플레이 대화는 응답 속도가 핵심이므로 solar-mini4 우선, solar-pro4 폴백
  const candidates = Array.from(
    new Set(["solar-mini4", preferred, "solar-pro4"])
  );

  let lastErr = "";
  for (const model of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), model === "solar-mini4" ? 18000 : 30000);
    try {
      const res = await fetch("https://api.upstage.ai/v1/solar/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
          max_tokens: 1200,
          temperature: 0.7,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content?.trim() || "";
        if (content) return content;
      } else {
        lastErr = `${model}:${res.status}`;
      }
    } catch (e) {
      lastErr = `${model}:${e instanceof Error ? e.message : String(e)}`;
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(lastErr || "AI 응답 실패");
}

function parseJsonObject(raw: string): Record<string, unknown> | null {
  const cleaned = raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]);
    } catch {
      return null;
    }
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const topic = String(body.topic || "해외여행 회화").trim();
    const level = body.level === "왕초보" ? "왕초보" : "여행 실전";
    const staffRole = String(body.staffRole || "현지 직원").trim();
    const situation = String(body.situation || "").trim();
    const userMessage = String(body.userMessage || "").trim().slice(0, 300);
    const history: { role: "staff" | "me"; text: string }[] = Array.isArray(body.history)
      ? body.history.slice(-10)
      : [];

    if (!userMessage) {
      return NextResponse.json({ success: false, error: "메시지를 입력해 주세요." }, { status: 400 });
    }

    const historyText = history
      .map((h) => `${h.role === "staff" ? staffRole : "여행자(나)"}: ${h.text}`)
      .join("\n");

    const systemPrompt =
      "당신은 해외여행 실전 영어 롤플레이 파트너이자 따뜻한 원어민 코치입니다. 학습자가 영어로 서툴게 말하거나 한국어를 섞어 말해도 의도를 정확히 이해해 현지 직원 역할로 자연스럽게 대화를 이어가고, 동시에 원어민이 실제로 쓰는 더 자연스러운 영어 표현을 친절하게 코칭합니다. 반드시 순수 JSON만 출력하세요.";

    const userPrompt = `상황: ${topic} (${situation})
당신의 역할: ${staffRole}
난이도: ${level}

[지금까지의 대화]
${historyText || "(첫 대화)"}
여행자(나): ${userMessage}

[응답 규칙]
1. staffReplyEn: ${staffRole} 입장에서 자연스럽게 이어가는 영어 답변 1~2문장 (${
      level === "왕초보" ? "쉽고 짧게" : "자연스러운 현지 원어민 표현으로"
    }).
2. staffReplyKo: staffReplyEn의 자연스러운 한국어 해석.
3. feedback:
   - isNatural: 여행자의 문장이 현지에서 충분히 자연스러운 영어였으면 true, 다듬으면 좋거나 한국어/콩글리시가 섞였으면 false
   - betterEn: 여행자가 말하려던 의도를 원어민이 가장 자연스럽게 말하는 영어 1문장
   - pronunciation: betterEn의 쉬운 한글 발음 표기
   - tipKo: 잘한 점 칭찬 + 왜 betterEn이 자연스러운지 따뜻한 1문장 코칭 (한국어)
4. suggestedReplies: 학습자가 다음 턴에 바로 따라 말해 볼 수 있는 자연스러운 영어 답변 아이디어 2개 ({ en, ko }).
5. isConversationComplete: 대화가 자연스럽게 마무리(감사 인사·작별 등)되었으면 true, 계속 이어갈 수 있으면 false.

아래 JSON 형식으로만 응답하세요:
{
  "staffReplyEn": "...",
  "staffReplyKo": "...",
  "feedback": {
    "isNatural": false,
    "betterEn": "...",
    "pronunciation": "...",
    "tipKo": "..."
  },
  "suggestedReplies": [
    { "en": "...", "ko": "..." },
    { "en": "...", "ko": "..." }
  ],
  "isConversationComplete": false
}`;

    const raw = await callSolarRoleplay(systemPrompt, userPrompt);
    const parsed = parseJsonObject(raw);
    if (!parsed || typeof parsed.staffReplyEn !== "string") {
      throw new Error("응답 파싱 실패");
    }

    const fb =
      parsed.feedback && typeof parsed.feedback === "object"
        ? (parsed.feedback as Record<string, unknown>)
        : {};

    const suggestedReplies = Array.isArray(parsed.suggestedReplies)
      ? parsed.suggestedReplies
          .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
          .map((r) => ({
            en: String(r.en || "").trim(),
            ko: String(r.ko || "").trim(),
          }))
          .filter((r) => r.en && r.ko)
      : [];

    return NextResponse.json({
      success: true,
      reply: {
        staffReplyEn: String(parsed.staffReplyEn).trim(),
        staffReplyKo: String(parsed.staffReplyKo || "").trim(),
        feedback: {
          isNatural: Boolean(fb.isNatural),
          betterEn: String(fb.betterEn || "").trim(),
          pronunciation: String(fb.pronunciation || "").trim(),
          tipKo: String(fb.tipKo || "").trim(),
        },
        suggestedReplies,
        isConversationComplete: Boolean(parsed.isConversationComplete),
      },
    });
  } catch (err) {
    console.error("[/api/english/roleplay]", err);
    return NextResponse.json(
      {
        success: false,
        error: "대화 응답을 불러오지 못했어요. 다시 한 번 보내보세요.",
      },
      { status: 500 }
    );
  }
}

