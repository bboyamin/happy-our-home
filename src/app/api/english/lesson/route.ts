import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;

export interface DialogueLine {
  speaker: "staff" | "me";
  en: string;
  ko: string;
  pronunciation: string;
  keyExpression?: string;
  tip?: string;
}

export interface PatternDrill {
  pattern: string;
  meaning: string;
  examples: { en: string; ko: string }[];
}

export interface SpeakingDrill {
  situationKo: string;
  targetKo: string;
  hintWords: string[];
  targetEn: string;
  pronunciation: string;
  altEn?: string;
}

export interface TravelEnglishLesson {
  id: string;
  topic: string;
  level: string;
  title: string;
  situation: string;
  staffRole: string;
  dialogue: DialogueLine[];
  patterns: PatternDrill[];
  speakingDrills: SpeakingDrill[];
  roleplayOpening: {
    en: string;
    ko: string;
    suggestedReplies: { en: string; ko: string }[];
  };
}

async function callSolarJson(systemPrompt: string, userPrompt: string): Promise<string> {
  const apiKey = process.env.SOLAR_API_KEY;
  if (!apiKey) {
    throw new Error("SOLAR_API_KEY가 설정되지 않았습니다.");
  }

  const preferred = process.env.SOLAR_MODEL || "solar-pro4";
  // 여행 영어 레슨은 실시간 대기 UX가 중요해 초고속 solar-mini4(약 3초)를 우선 사용하고 solar-pro4로 폴백
  const candidates = Array.from(
    new Set(["solar-mini4", preferred, "solar-pro4"])
  );

  let lastErr = "";
  for (const model of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), model === "solar-mini4" ? 20000 : 35000);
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
          max_tokens: 2800,
          temperature: 0.75,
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
  throw new Error(lastErr || "AI 응답을 불러오지 못했습니다.");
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
    const topic = String(body.topic || "식당 · 카페 주문").trim().slice(0, 80);
    const level = body.level === "왕초보" ? "왕초보" : "여행 실전";
    const excludeTitles: string[] = Array.isArray(body.excludeTitles)
      ? body.excludeTitles.map(String).slice(-12)
      : [];

    const levelGuide =
      level === "왕초보"
        ? "해외여행 초보자도 바로 입 밖으로 꺼낼 수 있도록 5~9단어 이내의 짧고 핵심적인 원어민 실생활 문장 위주"
        : "해외 현지에서 원어민과 자연스럽고 공손하게 대화할 수 있는 실전 여행 영어 문장 위주 (Could I~, Would it be possible to~, I was wondering if~ 등 포함)";

    const systemPrompt =
      "당신은 한국인 성인을 위한 최고 수준의 해외여행 실전 영어회화 전문 강사입니다. 교과서식 딱딱한 표현이 아니라 실제 미국·유럽·동남아 여행 현장에서 원어민이 매일 쓰는 100% 자연스럽고 정확한 영어 회화 레슨만 제작합니다. 반드시 순수 JSON만 출력하세요.";

    const userPrompt = `주제: ${topic}
난이도: ${level} (${levelGuide})
이전 학습 제목(겹치지 않게 새로운 세부 상황으로 출제): ${
      excludeTitles.length > 0 ? excludeTitles.join(" / ") : "없음"
    }

[레슨 구성 규칙]
1. dialogue: 현지 직원(staff)과 여행자(me)가 번갈아 나누는 실전 대화 정확히 6턴 (staff -> me -> staff -> me -> staff -> me 순서).
   - en: 100% 자연스러운 원어민 영어 문장 (따옴표나 화자 이름 포함 금지)
   - ko: 자연스러운 한국어 뜻
   - pronunciation: 영어 초보자도 따라 읽기 쉬운 자연스러운 한글 발음 표기 (예: "쿠다이 겟 어 테이블 포 투, 플리즈?")
   - keyExpression: 이 문장에서 꼭 외워야 할 핵심 청크 1개 (영어)
   - tip: 원어민 뉘앙스 또는 여행 꿀팁 1문장 (한국어)
2. patterns: 위 대화에서 뽑은 해외여행 만능 패턴 2개.
   - pattern: 빈칸([___])이 들어간 영어 패턴
   - meaning: 패턴의 한국어 뜻
   - examples: 실제 여행에서 바로 바꿔 쓸 수 있는 응용 문장 3개 ({ en, ko })
3. speakingDrills: 한국어 상황을 보고 직접 영어로 말해보는 Active Recall 스피킹 연습 3개.
   - situationKo: 짧은 상황 설명
   - targetKo: 말해야 할 한국어 문장
   - hintWords: 떠올릴 영어 핵심 단어 2~3개 배열
   - targetEn: 자연스러운 모범 영어 문장
   - pronunciation: 한글 발음 표기
   - altEn: 같은 뜻의 또 다른 자연스러운 영어 표현 1개
4. roleplayOpening: 3단계 AI 실전 롤플레이를 시작할 현지 직원의 첫마디 ({ en, ko })와 학습자가 답할 때 참고할 추천 답변 2개 ({ en, ko }).

아래 JSON 형식으로만 응답하세요:
{
  "title": "구체적인 여행 상황 제목 (한국어, 예: 호텔 얼리 체크인과 조식 시간 문의하기)",
  "situation": "현장 분위기 설명 1문장 (한국어)",
  "staffRole": "현지 직원 역할 (예: 호텔 프런트 직원 · Receptionist)",
  "dialogue": [
    {
      "speaker": "staff",
      "en": "...",
      "ko": "...",
      "pronunciation": "...",
      "keyExpression": "...",
      "tip": "..."
    }
  ],
  "patterns": [
    {
      "pattern": "Could I get [___], please?",
      "meaning": "~ 좀 주실 수 있나요?",
      "examples": [
        { "en": "...", "ko": "..." }
      ]
    }
  ],
  "speakingDrills": [
    {
      "situationKo": "...",
      "targetKo": "...",
      "hintWords": ["...", "..."],
      "targetEn": "...",
      "pronunciation": "...",
      "altEn": "..."
    }
  ],
  "roleplayOpening": {
    "en": "...",
    "ko": "...",
    "suggestedReplies": [
      { "en": "...", "ko": "..." },
      { "en": "...", "ko": "..." }
    ]
  }
}`;

    const raw = await callSolarJson(systemPrompt, userPrompt);
    const parsed = parseJsonObject(raw);
    if (
      !parsed ||
      typeof parsed.title !== "string" ||
      !Array.isArray(parsed.dialogue) ||
      parsed.dialogue.length < 4
    ) {
      throw new Error("레슨 형식이 올바르지 않습니다.");
    }

    const dialogue: DialogueLine[] = parsed.dialogue
      .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === "object"))
      .map((d, idx) => ({
        speaker: (d.speaker === "me"
          ? "me"
          : d.speaker === "staff"
          ? "staff"
          : idx % 2 === 0
          ? "staff"
          : "me") as "staff" | "me",
        en: String(d.en || "").trim(),
        ko: String(d.ko || "").trim(),
        pronunciation: String(d.pronunciation || "").trim(),
        keyExpression: typeof d.keyExpression === "string" ? d.keyExpression.trim() : undefined,
        tip: typeof d.tip === "string" ? d.tip.trim() : undefined,
      }))
      .filter((d) => d.en && d.ko);

    const patterns: PatternDrill[] = Array.isArray(parsed.patterns)
      ? parsed.patterns
          .filter((p): p is Record<string, unknown> => Boolean(p && typeof p === "object"))
          .map((p) => ({
            pattern: String(p.pattern || "").trim(),
            meaning: String(p.meaning || "").trim(),
            examples: Array.isArray(p.examples)
              ? p.examples
                  .filter((ex): ex is Record<string, unknown> => Boolean(ex && typeof ex === "object"))
                  .map((ex) => ({
                    en: String(ex.en || "").trim(),
                    ko: String(ex.ko || "").trim(),
                  }))
                  .filter((ex) => ex.en && ex.ko)
              : [],
          }))
          .filter((p) => p.pattern && p.examples.length > 0)
      : [];

    const speakingDrills: SpeakingDrill[] = Array.isArray(parsed.speakingDrills)
      ? parsed.speakingDrills
          .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
          .map((s) => ({
            situationKo: String(s.situationKo || "").trim(),
            targetKo: String(s.targetKo || "").trim(),
            hintWords: Array.isArray(s.hintWords)
              ? s.hintWords.map((w) => String(w).trim()).filter(Boolean)
              : [],
            targetEn: String(s.targetEn || "").trim(),
            pronunciation: String(s.pronunciation || "").trim(),
            altEn: typeof s.altEn === "string" && s.altEn.trim() ? s.altEn.trim() : undefined,
          }))
          .filter((s) => s.targetKo && s.targetEn)
      : [];

    const rpObj =
      parsed.roleplayOpening && typeof parsed.roleplayOpening === "object"
        ? (parsed.roleplayOpening as Record<string, unknown>)
        : {};

    const suggestedReplies = Array.isArray(rpObj.suggestedReplies)
      ? rpObj.suggestedReplies
          .filter((r): r is Record<string, unknown> => Boolean(r && typeof r === "object"))
          .map((r) => ({
            en: String(r.en || "").trim(),
            ko: String(r.ko || "").trim(),
          }))
          .filter((r) => r.en && r.ko)
      : [];

    const lesson: TravelEnglishLesson = {
      id: `en-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      topic,
      level,
      title: String(parsed.title).trim(),
      situation: String(parsed.situation || "").trim(),
      staffRole: String(parsed.staffRole || "현지 직원").trim(),
      dialogue,
      patterns,
      speakingDrills,
      roleplayOpening: {
        en: String(rpObj.en || dialogue[0]?.en || "Hello! How can I help you today?").trim(),
        ko: String(rpObj.ko || dialogue[0]?.ko || "안녕하세요! 무엇을 도와드릴까요?").trim(),
        suggestedReplies:
          suggestedReplies.length > 0
            ? suggestedReplies
            : dialogue
                .filter((d) => d.speaker === "me")
                .slice(0, 2)
                .map((d) => ({ en: d.en, ko: d.ko })),
      },
    };

    return NextResponse.json({ success: true, lesson });
  } catch (err) {
    console.error("[/api/english/lesson]", err);
    return NextResponse.json(
      {
        success: false,
        error: "회화 레슨을 생성하는 중 일시적인 오류가 발생했어요. 다시 시도해 주세요.",
      },
      { status: 500 }
    );
  }
}
