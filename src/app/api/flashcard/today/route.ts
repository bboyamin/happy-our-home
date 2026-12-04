import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { getKstNow, toYmd } from "@/lib/dateUtils";
import { MemberId } from "@/types/family";

export type FlashcardSubject = "vocab" | "history" | "science";

export interface DailyFlashcardData {
  id: string;
  dateYmd: string;
  subject: FlashcardSubject;
  subjectLabel: string;
  subTag: string;
  front: string;
  subHint: string;
  answer: string;
  tip: string;
  exampleEn?: string;
  exampleKo?: string;
  completedBy: MemberId[];
}

const SUBJECT_META: Record<
  FlashcardSubject,
  { label: string; promptGuide: string; subThemes: string[] }
> = {
  vocab: {
    label: "수능 영단어",
    promptGuide:
      "대한민국 고1~고3 수능·모의고사 빈출 핵심 영단어 1개를 출제하세요. front에는 영단어(원형), subHint에는 품사·한글 발음, answer에는 핵심 뜻 1~2개, tip에는 고등학생이 절대 안 까먹는 1줄 어원/연상 암기 꿀팁, exampleEn에는 짧은 영어 예문 1문장, exampleKo에는 자연스러운 한국어 해석을 넣으세요.",
    subThemes: [
      "수능 빈출 핵심 동사 (C1/B2 수준)",
      "수능 빈출 핵심 형용사 (추상·태도 표현)",
      "수능 빈출 핵심 명사 (사회·심리 지문)",
      "수능 1등급 빈출 다의어 (뜻이 2가지 이상)",
      "수능 빈출 구동사·숙어 (2~3단어)",
      "스펠링·뜻이 헷갈리기 쉬운 혼동 어휘",
      "인문·철학·예술 지문 빈출 고급 어휘",
      "과학·환경·기술 지문 빈출 고급 어휘",
    ],
  },
  history: {
    label: "한국사 핵심",
    promptGuide:
      "대한민국 고1~고3 수능 한국사 필수 개념·사건·제도·인물 1개를 출제하세요. front에는 핵심 키워드나 짧은 질문, subHint에는 시대 구분, answer에는 시험에 꼭 나오는 핵심 정답 1~2줄, tip에는 헷갈리기 쉬운 포인트나 연상 암기 팁 1줄을 넣으세요.",
    subThemes: [
      "선사 시대·고조선·여러 나라의 성장",
      "삼국 시대 (고구려·백제·신라의 발전과 문화)",
      "남북국 시대 (통일 신라·발해)",
      "고려 전기 (제도 정비·대외 항쟁·문화)",
      "고려 후기 (무신 정권·원 간섭기·공민왕 개혁)",
      "조선 전기 (통치 체제·훈민정음·사림과 붕당)",
      "조선 후기 (제도 변화·실학·서민 문화·세도 정치)",
      "개항기·근대 개혁 운동·대한제국",
      "일제 강점기 (통치 방식 변화·독립운동 단체)",
      "광복 이후·대한민국 정부 수립·민주화·현대사",
    ],
  },
  science: {
    label: "탐구 핵심",
    promptGuide:
      "대한민국 고1~고3 통합과학·통합사회·과탐/사탐 중 수능·내신에 자주 나오는 핵심 개념 1개를 출제하세요. front에는 개념명 또는 짧은 질문, subHint에는 세부 과목명, answer에는 명쾌한 1~2줄 핵심 정리, tip에는 일상 예시로 쉽게 이해하는 1줄 암기 팁을 넣으세요.",
    subThemes: [
      "통합과학 · 물리학 (힘·운동·에너지·파동·전자기)",
      "통합과학 · 화학 (원소·화학결합·산화환원·산과 염기)",
      "통합과학 · 생명과학 (세포·유전·항상성·생태계)",
      "통합과학 · 지구과학 (우주·판구조론·대기·기후 변화)",
      "통합사회 · 경제 (시장 원리·환율·물가·금융·무역)",
      "통합사회 · 정치와 법 (헌법·기본권·선거·삼권분립)",
      "통합사회 · 사회문화 (사회 계층·문화 변동·사회화·연구방법)",
      "통합사회 · 생활과 윤리 (윤리 사상가·정의론·환경·정보윤리)",
    ],
  },
};

function pickSubTheme(dateYmd: string, subject: FlashcardSubject): string {
  const themes = SUBJECT_META[subject].subThemes;
  const [y, m, d] = dateYmd.split("-").map(Number);
  const dayNum = Math.floor(Date.UTC(y || 2026, (m || 1) - 1, d || 1) / 86400000);
  const idx = ((dayNum % themes.length) + themes.length) % themes.length;
  return themes[idx];
}

function normalizeFrontKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/\([^)]*\)/g, "")
    .replace(/[^a-z0-9가-힣]/g, "")
    .slice(0, 12);
}

function getSubjectForDate(kstDate: Date): FlashcardSubject {
  const dow = kstDate.getUTCDay(); // 0=Sun, 1=Mon, 2=Tue, 3=Wed, 4=Thu, 5=Fri, 6=Sat
  if (dow === 1 || dow === 4 || dow === 0) return "vocab";
  if (dow === 2 || dow === 5) return "history";
  return "science";
}

function getFallbackCard(dateYmd: string, subject: FlashcardSubject): DailyFlashcardData {
  if (subject === "history") {
    return {
      id: `fallback-${dateYmd}`,
      dateYmd,
      subject: "history",
      subjectLabel: "한국사 핵심",
      subTag: "조선 후기 · 실학",
      front: "대동법 (1608)의 핵심 내용은?",
      subHint: "조선 후기 · 광해군 때 시작",
      answer: "집집마다 특산물(공납)을 내던 것을 토지 면적에 따라 쌀·베·동전으로 통일해 걷은 제도예요.",
      tip: "특산물 대신 '땅 넓이' 기준으로 바꿨기 때문에 양반 지주들이 반대해 전국 시행까지 100년이 걸렸어요!",
      completedBy: [],
    };
  }
  if (subject === "science") {
    return {
      id: `fallback-${dateYmd}`,
      dateYmd,
      subject: "science",
      subjectLabel: "탐구 핵심",
      subTag: "통합과학 · 생명",
      front: "삼투(Osmosis) 현상이란?",
      subHint: "세포막 · 물질 이동",
      answer: "반투과성 막을 사이에 두고 물(용매)이 저농도에서 고농도 쪽으로 이동하는 현상이에요.",
      tip: "배추를 소금에 절이면 배추 속 물이 짠 바깥(고농도)으로 빠져나가 숨이 죽는 원리예요!",
      completedBy: [],
    };
  }
  return {
    id: `fallback-${dateYmd}`,
    dateYmd,
    subject: "vocab",
    subjectLabel: "수능 영단어",
    subTag: "수능 1등급 빈출",
    front: "resilient",
    subHint: "형용사 · 리질리언트",
    answer: "회복력이 강한, 금세 다시 일어서는",
    tip: "re(다시) + sil(뛰어오르다) = 넘어져도 용수철처럼 다시 튕겨 오르는 힘!",
    exampleEn: "She stayed resilient even after a tough exam.",
    exampleKo: "그녀는 어려운 시험 뒤에도 금세 회복하며 흔들리지 않았다.",
    completedBy: [],
  };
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

async function generateFlashcardWithAi(
  subject: FlashcardSubject,
  dateYmd: string,
  recentFronts: string[]
): Promise<{
  subTag: string;
  front: string;
  subHint: string;
  answer: string;
  tip: string;
  exampleEn?: string;
  exampleKo?: string;
} | null> {
  const apiKey = process.env.SOLAR_API_KEY;
  if (!apiKey) return null;

  const meta = SUBJECT_META[subject];
  const subTheme = pickSubTheme(dateYmd, subject);
  const preferred = process.env.SOLAR_MODEL || "solar-pro4";
  const candidates = Array.from(new Set(["solar-mini4", preferred, "solar-pro4"]));
  const recentKeys = new Set(recentFronts.map(normalizeFrontKey).filter(Boolean));

  const systemPrompt = `당신은 대한민국 고등학교 1~3학년 학생들을 위해 매일 1장씩 '1분 암기 플래시카드'를 만들어 주는 다정한 일타 강사입니다.
- 아이들이 기숙사에서 10초 만에 톡 뒤집어 보고 '오, 이건 안 까먹겠다!' 할 만큼 짧고 명쾌하고 친근한 말투를 쓰세요.
- 반드시 사실에 100% 정확한 수능/교과서 개념만 출제하세요.
- '최근 출제된 항목'에 있는 단어나 개념은 비슷한 표현이라도 절대 중복 출제하지 마세요.
- JSON 객체로만 출력하세요.`;

  const buildUserPrompt = (extraReject?: string) => `오늘 날짜: ${dateYmd}
과목: ${meta.label}
오늘 지정 세부 영역(반드시 이 영역에서 출제): ${subTheme}
가이드: ${meta.promptGuide}
최근 출제된 항목(절대 중복 금지): ${recentFronts.length > 0 ? recentFronts.join(", ") : "없음"}${
    extraReject ? `\n방금 중복으로 거절된 항목(반드시 완전히 다른 개념으로 출제): ${extraReject}` : ""
  }

아래 JSON 형식으로만 답하세요:
{
  "subTag": "짧은 분류 태그 (12자 이내)",
  "front": "앞면 핵심 단어 또는 짧은 질문 (28자 이내)",
  "subHint": "앞면 보조 힌트 (22자 이내)",
  "answer": "뒷면 핵심 정답/뜻 (1~2줄, 65자 이내)",
  "tip": "고등학생 눈높이 1줄 암기 꿀팁 (70자 이내)",
  "exampleEn": "영단어일 때만 짧은 영어 예문 1문장 (아니면 빈 문자열)",
  "exampleKo": "영단어일 때만 예문 한국어 해석 (아니면 빈 문자열)"
}`;

  const callOnce = async (promptText: string, temperature: number) => {
    for (const model of candidates) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), model === "solar-mini4" ? 18000 : 28000);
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
              { role: "user", content: promptText },
            ],
            max_tokens: 700,
            temperature,
          }),
          signal: controller.signal,
        });

        if (!res.ok) continue;
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content?.trim() || "";
        const parsed = safeParseJson<{
          subTag?: string;
          front?: string;
          subHint?: string;
          answer?: string;
          tip?: string;
          exampleEn?: string;
          exampleKo?: string;
        }>(content);

        if (parsed && parsed.front && parsed.answer && parsed.tip) {
          return {
            subTag: String(parsed.subTag || meta.label).trim(),
            front: String(parsed.front).trim(),
            subHint: String(parsed.subHint || meta.label).trim(),
            answer: String(parsed.answer).trim(),
            tip: String(parsed.tip).trim(),
            exampleEn: parsed.exampleEn ? String(parsed.exampleEn).trim() : "",
            exampleKo: parsed.exampleKo ? String(parsed.exampleKo).trim() : "",
          };
        }
      } catch {
        // try next fallback model
      } finally {
        clearTimeout(timer);
      }
    }
    return null;
  };

  const first = await callOnce(buildUserPrompt(), 0.85);
  if (!first) return null;

  // 서버 측 중복 검증: 최근 60일 내 이미 출제된 핵심 개념과 겹치면 1회 강제 재출제
  const firstKey = normalizeFrontKey(first.front);
  if (firstKey && recentKeys.has(firstKey)) {
    const retry = await callOnce(buildUserPrompt(first.front), 0.98);
    if (retry) return retry;
  }

  return first;
}

function rowToCard(row: Record<string, unknown>, dateYmd: string): DailyFlashcardData {
  const extra =
    row.admissions_questions && typeof row.admissions_questions === "object"
      ? (row.admissions_questions as Record<string, unknown>)
      : {};
  const subjectRaw = String(extra.subject || "vocab") as FlashcardSubject;
  const subject: FlashcardSubject =
    subjectRaw === "history" || subjectRaw === "science" ? subjectRaw : "vocab";

  return {
    id: String(row.id),
    dateYmd,
    subject,
    subjectLabel: String(row.category || SUBJECT_META[subject].label),
    subTag: String(extra.subTag || SUBJECT_META[subject].label),
    front: String(row.title || ""),
    subHint: String(extra.subHint || ""),
    answer: String(row.summary || ""),
    tip: String(row.student_view || ""),
    exampleEn: extra.exampleEn ? String(extra.exampleEn) : "",
    exampleKo: extra.exampleKo ? String(extra.exampleKo) : "",
    completedBy: Array.isArray(row.essay_keywords)
      ? (row.essay_keywords as MemberId[])
      : [],
  };
}

export async function GET() {
  const kst = getKstNow();
  const todayYmd = toYmd(kst);
  const subject = getSubjectForDate(kst);

  const sb = isSupabaseConfigured ? getSupabaseClient() : null;

  // 1. Supabase에 오늘 날짜 카드가 이미 있으면 즉시 반환 (0.1초)
  if (sb) {
    const { data: existing } = await sb
      .from("lounge_items")
      .select("*")
      .eq("kind", "daily_flashcard")
      .eq("source_url", todayYmd)
      .order("created_at", { ascending: false })
      .limit(1);

    if (existing && existing.length > 0) {
      return NextResponse.json({
        success: true,
        cached: true,
        card: rowToCard(existing[0], todayYmd),
      });
    }
  }

  // 2. 최근 60일 출제 항목 조회 (중복 방지)
  let recentFronts: string[] = [];
  if (sb) {
    const { data: recentRows } = await sb
      .from("lounge_items")
      .select("title")
      .eq("kind", "daily_flashcard")
      .order("created_at", { ascending: false })
      .limit(60);
    if (recentRows) {
      recentFronts = recentRows.map((r) => String(r.title || "")).filter(Boolean);
    }
  }

  // 3. Upstage AI로 오늘의 1장 생성
  const generated = await generateFlashcardWithAi(subject, todayYmd, recentFronts);
  if (!generated) {
    return NextResponse.json({
      success: true,
      cached: false,
      fallback: true,
      card: getFallbackCard(todayYmd, subject),
    });
  }

  const meta = SUBJECT_META[subject];
  const cardPayload: DailyFlashcardData = {
    id: `flashcard-${todayYmd}`,
    dateYmd: todayYmd,
    subject,
    subjectLabel: meta.label,
    subTag: generated.subTag,
    front: generated.front,
    subHint: generated.subHint,
    answer: generated.answer,
    tip: generated.tip,
    exampleEn: generated.exampleEn || "",
    exampleKo: generated.exampleKo || "",
    completedBy: [],
  };

  // 4. Supabase에 저장 (동시 요청 시에도 오늘 날짜 1장 공유)
  if (sb) {
    const { data: inserted } = await sb
      .from("lounge_items")
      .insert({
        kind: "daily_flashcard",
        owner_id: "dad",
        category: meta.label,
        title: generated.front,
        summary: generated.answer,
        student_view: generated.tip,
        admissions_questions: {
          subject,
          subTag: generated.subTag,
          subHint: generated.subHint,
          exampleEn: generated.exampleEn || "",
          exampleKo: generated.exampleKo || "",
        },
        essay_keywords: [],
        source_url: todayYmd,
      })
      .select("*")
      .single();

    if (inserted) {
      return NextResponse.json({
        success: true,
        cached: false,
        card: rowToCard(inserted, todayYmd),
      });
    }
  }

  return NextResponse.json({
    success: true,
    cached: false,
    card: cardPayload,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { cardId, memberId } = body as { cardId?: string; memberId?: MemberId };
    if (!cardId || !memberId) {
      return NextResponse.json({ error: "cardId와 memberId가 필요합니다." }, { status: 400 });
    }

    const sb = isSupabaseConfigured ? getSupabaseClient() : null;
    if (!sb || cardId.startsWith("fallback-") || cardId.startsWith("flashcard-")) {
      return NextResponse.json({ success: true, completedBy: [memberId] });
    }

    const { data: row } = await sb
      .from("lounge_items")
      .select("essay_keywords")
      .eq("id", cardId)
      .single();

    const prev: MemberId[] = Array.isArray(row?.essay_keywords)
      ? (row.essay_keywords as MemberId[])
      : [];
    const next: MemberId[] = prev.includes(memberId) ? prev : [...prev, memberId];

    await sb
      .from("lounge_items")
      .update({ essay_keywords: next })
      .eq("id", cardId);

    return NextResponse.json({ success: true, completedBy: next });
  } catch (err) {
    console.error("[/api/flashcard/today POST]", err);
    return NextResponse.json({ error: "완료 처리 중 오류가 발생했습니다." }, { status: 500 });
  }
}
