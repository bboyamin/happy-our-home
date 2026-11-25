import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

interface ChatMsg {
  role: "system" | "user" | "assistant";
  content: string;
}

const SYSTEM_BASE = `당신은 대한민국 고등학교 1학년·3학년 자녀를 따뜻하게 돕는 '시사상식 & 대입 입학사정관 멘토'입니다.
- 딱딱한 교과서 말투가 아니라, 고등학생이 기숙사에서 쉬는 시간에 편하게 읽어도 머리에 쏙 들어오는 친근하고 명쾌한 어조를 사용하세요.
- 동시에 대학 입학사정관의 시선에서 학생부 종합전형 면접, 논술, 세특(세부능력 및 특기사항) 탐구로 연결할 수 있는 날카롭고 실질적인 인사이트를 제공합니다.
- 사실이 불확실한 최신 통계 수치를 지어내지 말고, 핵심 개념과 찬반 쟁점·구조적 관점을 정확하게 짚어 주세요.`;

async function callUpstageWithFallback(messages: ChatMsg[], maxTokens = 1400, temperature = 0.65) {
  const apiKey = process.env.SOLAR_API_KEY;
  if (!apiKey) {
    throw new Error("SOLAR_API_KEY 환경변수가 설정되지 않았습니다.");
  }

  const preferred = process.env.SOLAR_MODEL || "solar-pro4";
  // 설정된 모델 우선 시도, 계정 권한/모델명에 따라 자동 폴백
  const candidates = Array.from(
    new Set([preferred, "solar-pro4", "solar-pro2", "solar-pro", "solar-mini4", "solar-mini"])
  );

  let lastError = "";
  for (const model of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);
    try {
      const res = await fetch("https://api.upstage.ai/v1/solar/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: maxTokens,
          temperature,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content?.trim() || "";
        if (content) {
          return { model: data.model || model, content };
        }
      } else {
        lastError = `${model}: HTTP ${res.status}`;
      }
    } catch (err) {
      lastError = `${model}: ${err instanceof Error ? err.message : String(err)}`;
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error(`Upstage AI 호출 실패 (${lastError})`);
}

function safeParseJson<T>(raw: string): T | null {
  try {
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { mode } = body as { mode: string };

    if (mode === "daily_issue" || mode === "custom_topic" || mode === "summarize_scrap") {
      let userPrompt = "";

      if (mode === "daily_issue") {
        const category = body.category || "공통 시사";
        const excludeTitles = Array.isArray(body.excludeTitles) ? body.excludeTitles.join(", ") : "";
        userPrompt = `분야: "${category}"
기존에 다룬 주제(${excludeTitles || "없음"})와 겹치지 않는, 지금 대한민국 고1·고3 학생이 꼭 알아두면 좋은 최신 핵심 시사 이슈 1가지를 선정해 아래 JSON 형식으로만 응답해 주세요.

{
  "category": "분야명 (예: AI · 윤리, 경제 · 사회, 과학 · 의약, 기후 · 환경, 인문 · 문화)",
  "title": "호기심이 생기는 깔끔한 제목 (30자 내외)",
  "summary": "핵심 배경과 쟁점을 고등학생 눈높이에서 쉽게 2~3문장으로 요약",
  "studentView": "고등학생이 이 이슈를 어떻게 바라보고 자기 생각으로 발전시키면 좋을지 입학사정관 팁 포함 2~3문장",
  "admissionsQuestions": [
    "실제 대입 면접/논술에서 나올 법한 날카로운 예상 질문 1",
    "실제 대입 면접/논술에서 나올 법한 날카로운 예상 질문 2"
  ],
  "essayKeywords": ["핵심개념1", "핵심개념2", "핵심개념3", "핵심개념4"]
}`;
      } else if (mode === "custom_topic") {
        const topic = String(body.topic || "").trim();
        const studentLabel = body.studentLabel || "고등학생";
        if (!topic) {
          return NextResponse.json({ error: "관심 주제를 입력해 주세요." }, { status: 400 });
        }
        userPrompt = `학생 정보: ${studentLabel}
학생이 직접 입력한 관심 주제/키워드: "${topic}"

이 주제를 바탕으로 요즘 시사 흐름과 대입 입학사정관 관점(면접·논술·세특 탐구 연결)을 담아 아래 JSON 형식으로만 응답해 주세요.

{
  "category": "맞춤 주제 · ${topic.slice(0, 12)}",
  "title": "주제와 최신 쟁점을 엮은 탐구 제목 (35자 내외)",
  "summary": "이 주제가 지금 왜 중요하고 어떤 핵심 쟁점이 있는지 2~3문장 요약",
  "studentView": "입학사정관이 이 주제를 탐구한 학생에게서 보고 싶어 하는 포인트와 차별화 전략 2~3문장",
  "admissionsQuestions": [
    "이 주제로 지원했을 때 면접관이 던질 핵심 질문 1",
    "이 주제로 지원했을 때 면접관이 던질 꼬리 질문 2"
  ],
  "essayKeywords": ["탐구키워드1", "탐구키워드2", "탐구키워드3", "탐구키워드4"]
}`;
      } else if (mode === "summarize_scrap") {
        const rawTitle = String(body.title || "").trim();
        const rawContent = String(body.content || "").trim();
        if (!rawTitle && !rawContent) {
          return NextResponse.json({ error: "공유할 기사 제목이나 내용을 입력해 주세요." }, { status: 400 });
        }
        userPrompt = `부모님이 자녀에게 보여주고 싶어 공유한 시사 기사/자료입니다.
제목: ${rawTitle}
내용/메모: ${rawContent}

아이들이 부담 없이 읽고 대입 면접·논술 인사이트까지 얻을 수 있도록 아래 JSON 형식으로만 정리해 주세요.

{
  "category": "부모님 추천 스크랩",
  "title": "${rawTitle || "부모님이 보낸 시사 스크랩"}",
  "summary": "핵심 내용을 고등학생이 1분 만에 이해할 수 있게 2~3문장으로 요약",
  "studentView": "이 자료를 대입 면접·논술이나 세특 탐구로 어떻게 연결하면 좋을지 따뜻한 조언 2~3문장",
  "admissionsQuestions": [
    "이 자료를 읽고 생각해 볼 면접/토론 질문 1",
    "이 자료를 읽고 생각해 볼 논술/탐구 질문 2"
  ],
  "essayKeywords": ["키워드1", "키워드2", "키워드3", "키워드4"]
}`;
      }

      const result = await callUpstageWithFallback(
        [
          { role: "system", content: SYSTEM_BASE },
          { role: "user", content: userPrompt },
        ],
        1200,
        0.65
      );

      const parsed = safeParseJson<{
        category: string;
        title: string;
        summary: string;
        studentView: string;
        admissionsQuestions: string[];
        essayKeywords: string[];
      }>(result.content);

      if (!parsed) {
        return NextResponse.json(
          { error: "AI 응답 형식을 정리하는 중 문제가 발생했어요. 다시 시도해 주세요." },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        model: result.model,
        item: parsed,
      });
    }

    if (mode === "mentor_chat") {
      const history: ChatMsg[] = Array.isArray(body.messages) ? body.messages : [];
      const contextTitle = body.contextTitle ? `현재 보고 있는 시사 주제: ${body.contextTitle}\n` : "";
      const messages: ChatMsg[] = [
        {
          role: "system",
          content: `${SYSTEM_BASE}\n${contextTitle}답변은 모바일에서 읽기 편하게 문단을 짧게 나누고, 핵심 포인트는 불릿이나 번호로 정리해 주세요. 만약 학생이 자신의 면접/논술 생각을 적어줬다면: 1) 좋은 점 칭찬 2) 입학사정관 시선에서 보완하면 더 빛날 점 3) 예상 꼬리질문 1개 순서로 따뜻하고 실전적으로 피드백해 주세요.`,
        },
        ...history.slice(-8),
      ];

      const result = await callUpstageWithFallback(messages, 1400, 0.7);
      return NextResponse.json({
        success: true,
        model: result.model,
        reply: result.content,
      });
    }

    return NextResponse.json({ error: "지원하지 않는 요청 모드입니다." }, { status: 400 });
  } catch (err) {
    console.error("[/api/ai/lounge error]", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "AI 처리 중 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
