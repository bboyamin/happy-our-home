import { NextRequest, NextResponse } from "next/server";
import { HIGH_SCHOOL_QUIZZES } from "@/data/highSchoolQuizzes";

export type SuneungSubject = "국어" | "영어" | "한국사" | "탐구·상식" | "전 과목 종합";

interface GeneratedQuestion {
  id: string;
  subject: string;
  question: string;
  choices: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

const SUBJECT_GUIDELINES: Record<SuneungSubject, string> = {
  국어: "수능 국어(독서 추론, 언매 문법·음운 변동·높임법·품사, 문학 표현법·갈래 개념, 고난도 사자성어·한자어·맞춤법)",
  영어: "수능 영어(수능 1~2등급 빈출 어휘·혼동 어휘, 어법 핵심 포인트, 짧은 2~3문장 빈칸 추론·문맥 어휘). 보기는 깔끔한 한국어 뜻 또는 영어 표현 4지선다",
  한국사: "수능 한국사(선사~현대사 핵심 제도, 연표·사건 인과관계, 인물·단체·조약 구분, 평가원 기출 스타일)",
  "탐구·상식": "고등 사탐·과탐 핵심 개념(경제·정치와 법·윤리·사회문화·물리·화학·생명과학·지구과학 및 시사 핵심 원리)",
  "전 과목 종합": "국어, 영어, 한국사, 탐구·상식 4개 영역을 골고루 섞어서 5문제 구성",
};

async function callSolarForQuiz(prompt: string) {
  const apiKey = process.env.SOLAR_API_KEY;
  if (!apiKey) {
    throw new Error("NO_API_KEY");
  }

  const preferred = process.env.SOLAR_MODEL || "solar-pro4";
  const candidates = Array.from(
    new Set([preferred, "solar-pro4", "solar-pro2", "solar-pro", "solar-mini"])
  );

  let lastErr = "";
  for (const model of candidates) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 28000);
      const res = await fetch("https://api.upstage.ai/v1/solar/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            {
              role: "system",
              content:
                "당신은 대한민국 대입 수능·모의고사 출제위원입니다. 너무 쉬운 중학교 수준 문제는 절대 내지 말고, 고등학생이 실제로 헷갈리기 쉬운 알짜 수능 대비 4지선다 객관식 문제만 출제하세요. 반드시 사실관계와 정답 인덱스가 100% 정확해야 하며, 순수 JSON만 출력하세요.",
            },
            { role: "user", content: prompt },
          ],
          max_tokens: 2200,
          temperature: 0.75,
        }),
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (res.ok) {
        const data = await res.json();
        const content = data?.choices?.[0]?.message?.content?.trim() || "";
        if (content) return content;
      } else {
        lastErr = `${model}:${res.status}`;
      }
    } catch (e) {
      lastErr = `${model}:${e instanceof Error ? e.message : String(e)}`;
    }
  }
  throw new Error(lastErr || "SOLAR_FAILED");
}

function parseQuizArray(raw: string): GeneratedQuestion[] | null {
  try {
    const cleaned = raw
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsed = JSON.parse(cleaned);
    const list = Array.isArray(parsed) ? parsed : parsed?.questions;
    if (!Array.isArray(list)) return null;

    const valid: GeneratedQuestion[] = [];
    for (let i = 0; i < list.length; i++) {
      const item = list[i];
      if (
        typeof item?.question === "string" &&
        Array.isArray(item?.choices) &&
        item.choices.length === 4 &&
        item.choices.every((c: unknown) => typeof c === "string" && c.trim().length > 0) &&
        typeof item?.answerIndex === "number" &&
        item.answerIndex >= 0 &&
        item.answerIndex <= 3 &&
        typeof item?.explanation === "string"
      ) {
        valid.push({
          id: `sq-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          subject: typeof item.subject === "string" ? item.subject : "수능",
          question: item.question.trim(),
          choices: [
            item.choices[0].trim(),
            item.choices[1].trim(),
            item.choices[2].trim(),
            item.choices[3].trim(),
          ],
          answerIndex: item.answerIndex as 0 | 1 | 2 | 3,
          explanation: item.explanation.trim(),
        });
      }
    }
    return valid.length >= 3 ? valid.slice(0, 5) : null;
  } catch {
    const match = raw.match(/\{[\s\S]*\}|\[[\s\S]*\]/);
    if (match) {
      try {
        const inner = JSON.parse(match[0]);
        const list = Array.isArray(inner) ? inner : inner?.questions;
        if (Array.isArray(list)) {
          return parseQuizArray(JSON.stringify(list));
        }
      } catch {
        return null;
      }
    }
    return null;
  }
}

function buildFallbackQuestions(subject: SuneungSubject, excludeList: string[]): GeneratedQuestion[] {
  const mapSubject: Record<SuneungSubject, string[] | null> = {
    국어: ["국어"],
    영어: ["영단어"],
    한국사: ["한국사"],
    "탐구·상식": ["상식"],
    "전 과목 종합": null,
  };
  const allowed = mapSubject[subject];
  let pool = allowed
    ? HIGH_SCHOOL_QUIZZES.filter((q) => allowed.includes(q.subject))
    : [...HIGH_SCHOOL_QUIZZES];

  const excludeSet = new Set(excludeList);
  const fresh = pool.filter((q) => !excludeSet.has(q.question.slice(0, 24)));
  if (fresh.length >= 5) pool = fresh;

  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 5).map((q) => ({
    id: `${q.id}-${Date.now()}`,
    subject: q.subject === "영단어" ? "영어" : q.subject === "상식" ? "탐구·상식" : q.subject,
    question: q.question,
    choices: q.choices,
    answerIndex: q.answerIndex,
    explanation: q.explanation,
  }));
}

export async function POST(req: NextRequest) {
  let subject: SuneungSubject = "전 과목 종합";
  let excludeTopics: string[] = [];

  try {
    const body = await req.json();
    if (
      body.subject === "국어" ||
      body.subject === "영어" ||
      body.subject === "한국사" ||
      body.subject === "탐구·상식" ||
      body.subject === "전 과목 종합"
    ) {
      subject = body.subject;
    }
    const grade = body.grade === "고1" ? "고1" : "고3";
    excludeTopics = Array.isArray(body.excludeTopics)
      ? body.excludeTopics.map(String).slice(-35)
      : [];

    const gradeGuide =
      grade === "고3"
        ? "고3 수능 실전(평가원 1~2등급 수준, 매력적인 오답 선지 포함, 단순 암기보다 원리·구분·추론 중심)"
        : "고1 전국연합학력평가 및 내신 심화 수준(고등 필수 개념을 정확히 이해해야 맞출 수 있는 중상 난이도)";

    const prompt = `출제 대상: ${grade} (${gradeGuide})
출제 과목: ${subject} — ${SUBJECT_GUIDELINES[subject]}
출제 문항 수: 정확히 5문제

[중복 방지] 아래 기존 출제 문구/주제와 겹치지 않는 완전히 새로운 문제를 출제하세요:
${excludeTopics.length > 0 ? excludeTopics.join(" / ") : "없음"}

[출제 규칙]
1. 각 문제는 모바일에서 읽기 편하게 1~3문장 이내로 명확하게 작성하세요.
2. 정답(answerIndex: 0~3)은 4문제 이상 같은 번호에 몰리지 않게 골고루 분산하세요.
3. explanation은 정답인 이유와 오답 포인트를 1~2문장으로 명쾌하게 설명하세요.
4. 아래 JSON 형식으로만 응답하세요.

{
  "questions": [
    {
      "subject": "국어 또는 영어 또는 한국사 또는 탐구·상식",
      "question": "문제 지문",
      "choices": ["보기1", "보기2", "보기3", "보기4"],
      "answerIndex": 0,
      "explanation": "핵심 해설 1~2문장"
    }
  ]
}`;

    const raw = await callSolarForQuiz(prompt);
    const questions = parseQuizArray(raw);
    if (questions && questions.length >= 3) {
      return NextResponse.json({ success: true, questions });
    }
  } catch (err) {
    console.error("[/api/quiz/generate fallback]", err);
  }

  // 일시적 오류 시 내장 문제 은행으로 매끄럽게 폴백
  return NextResponse.json({
    success: true,
    questions: buildFallbackQuestions(subject, excludeTopics),
  });
}

