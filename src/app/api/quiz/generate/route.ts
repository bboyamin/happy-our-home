import { NextRequest, NextResponse } from "next/server";

export const maxDuration = 60;
import { HIGH_SCHOOL_QUIZZES } from "@/data/highSchoolQuizzes";

export type SuneungSubject = "국어" | "영어" | "수학" | "한국사" | "탐구·상식" | "전 과목 종합";

interface GeneratedQuestion {
  id: string;
  subject: string;
  question: string;
  choices: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  hint?: string;
  explanation: string;
}

const SUBJECT_GUIDELINES: Record<SuneungSubject, string> = {
  국어: "수능·모의고사 국어(핵심 문법·음운 변동·높임법·품사, 문학 표현법·개념어, 필수 사자성어·어휘·맞춤법)",
  영어: "수능·모의고사 영어(고등 필수 빈출 어휘·혼동 어휘, 기본~핵심 어법 포인트, 짧은 1~2문장 문맥 어휘). 보기는 깔끔한 한국어 뜻 또는 영어 표현 4지선다",
  수학: "고등 수학(모바일에서 종이·펜 없이 개념·공식·간단한 암산으로 풀 수 있는 객관식 문제. 수식은 LaTeX 대신 x², x³, √2, π, ≤, ≥, ≠, log₂8 같은 유니코드 기호로 깔끔하게 표기하고, 반드시 검산하여 정답이 100% 정확해야 함)",
  한국사: "수능 한국사(선사~현대사 핵심 제도, 주요 사건·조약·단체·인물 구분)",
  "탐구·상식": "고등 사탐·과탐 핵심 개념(경제·정치와 법·윤리·사회문화·물리·화학·생명과학·지구과학의 교과 필수 개념)",
  "전 과목 종합": "국어, 영어, 수학, 한국사, 탐구·상식 5개 영역을 1문제씩 골고루 섞어서 5문제 구성",
};

const MATH_FALLBACK_QUIZZES: GeneratedQuestion[] = [
  {
    id: "math-fb-1",
    subject: "수학",
    question: "log₂8 + log₂4 의 값은?",
    choices: ["3", "4", "5", "6"],
    answerIndex: 2,
    hint: "밑이 같은 로그의 덧셈은 진수끼리의 곱셈으로 바꾸거나, 8과 4를 각각 2의 거듭제곱으로 나타내 보세요.",
    explanation: "log₂8 = 3, log₂4 = 2이므로 3 + 2 = 5입니다. (또는 log₂(8×4) = log₂32 = 5)",
  },
  {
    id: "math-fb-2",
    subject: "수학",
    question: "이차방정식 x² - 5x + 6 = 0 의 두 근의 합과 곱의 합은?",
    choices: ["9", "10", "11", "12"],
    answerIndex: 2,
    hint: "이차방정식 ax² + bx + c = 0 에서 두 근의 합(-b/a)과 두 근의 곱(c/a) 공식을 떠올려 보세요.",
    explanation: "근과 계수의 관계에 의해 두 근의 합은 5, 두 근의 곱은 6이므로 5 + 6 = 11입니다.",
  },
  {
    id: "math-fb-3",
    subject: "수학",
    question: "첫째항이 2이고 공차가 3인 등차수열의 제5항은?",
    choices: ["11", "14", "15", "17"],
    answerIndex: 1,
    hint: "제5항은 첫째항에서 공차를 몇 번 더한 값일지 생각해 보세요. (aₙ = a₁ + (n-1)d)",
    explanation: "등차수열의 일반항 aₙ = a₁ + (n-1)d 이므로 a₅ = 2 + 4×3 = 14입니다.",
  },
  {
    id: "math-fb-4",
    subject: "수학",
    question: "다항함수 f(x) = x³ - 3x² + 2 에 대하여 f'(2)의 값은?",
    choices: ["-2", "0", "2", "4"],
    answerIndex: 1,
    hint: "먼저 xⁿ을 미분하면 n·xⁿ⁻¹이 된다는 공식을 써서 f'(x)를 구한 뒤, x = 2를 대입해 보세요.",
    explanation: "도함수 f'(x) = 3x² - 6x 이므로 f'(2) = 3(4) - 6(2) = 12 - 12 = 0입니다.",
  },
  {
    id: "math-fb-5",
    subject: "수학",
    question: "서로 다른 5개의 사탕 중 2개를 선택하는 조합 ₅C₂ 의 값은?",
    choices: ["8", "10", "15", "20"],
    answerIndex: 1,
    hint: "순서를 생각해서 2개를 뽑은 뒤(5×4), 순서가 중복되는 경우(2×1)로 나누어 보세요.",
    explanation: "₅C₂ = (5 × 4) / (2 × 1) = 10입니다.",
  },
  {
    id: "math-fb-6",
    subject: "수학",
    question: "집합 A = {1, 2, 3, 4}의 부분집합의 개수는?",
    choices: ["8개", "12개", "16개", "24개"],
    answerIndex: 2,
    hint: "각 원소 1, 2, 3, 4마다 부분집합에 '넣는다 / 안 넣는다' 2가지 선택지가 있다고 생각해 보세요.",
    explanation: "원소가 n개인 집합의 부분집합의 개수는 2ⁿ이므로 2⁴ = 16개입니다.",
  },
  {
    id: "math-fb-7",
    subject: "수학",
    question: "명제 'p → q'가 참일 때, 반드시 참인 명제는?",
    choices: ["q → p (역)", "~p → ~q (이)", "~q → ~p (대우)", "p → ~q"],
    answerIndex: 2,
    hint: "원래 명제의 가정과 결론을 바꾸고 둘 다 부정했을 때 참·거짓이 항상 일치하는 명제를 떠올려 보세요.",
    explanation: "원래 명제와 그 대우(~q → ~p)는 항상 참·거짓이 일치합니다.",
  },
  {
    id: "math-fb-8",
    subject: "수학",
    question: "sin 30° + cos 60° 의 값은?",
    choices: ["1/2", "1", "√2", "√3"],
    answerIndex: 1,
    hint: "30°와 60°는 합이 90°인 여각 관계이므로 sin 30°와 cos 60°의 특수각 값이 같다는 점을 떠올려 보세요.",
    explanation: "sin 30° = 1/2, cos 60° = 1/2 이므로 1/2 + 1/2 = 1입니다.",
  },
];

async function callSolarForQuiz(prompt: string) {
  const apiKey = process.env.SOLAR_API_KEY;
  if (!apiKey) {
    throw new Error("NO_API_KEY");
  }

  const preferred = process.env.SOLAR_MODEL || "solar-pro4";
  const candidates = Array.from(
    new Set(["solar-mini4", preferred, "solar-pro4"])
  );

  let lastErr = "";
  for (const model of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), model === "solar-mini4" ? 20000 : 30000);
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
            {
              role: "system",
              content:
                "당신은 대한민국 대입 수능·모의고사 출제위원입니다. 너무 쉬운 중학교 수준 문제는 절대 내지 말고, 고등학생이 실제로 헷갈리기 쉬운 알짜 수능 대비 4지선다 객관식 문제만 출제하세요. 반드시 사실관계와 계산, 해설(explanation), 정답 문자열(answer)이 100% 일치하고 정확해야 하며, 순수 JSON만 출력하세요.",
            },
            { role: "user", content: prompt },
          ],
          max_tokens: 2600,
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
  throw new Error(lastErr || "SOLAR_FAILED");
}

function stripChoicePrefix(text: string): string {
  let s = text.trim();
  const prefixRe = /^(?:[①②③④⑤]\s*|(?:\(\s*[1-5]\s*\)|\[\s*[1-5]\s*\]|[1-5]\))\s*|[1-5]\.\s+)/u;
  while (prefixRe.test(s)) {
    s = s.replace(prefixRe, "").trim();
  }
  return s;
}

function stripInlineChoicesFromQuestion(question: string): string {
  const q = question.trim();
  const i1 = q.indexOf("①");
  const i2 = i1 !== -1 ? q.indexOf("②", i1 + 1) : -1;
  const i3 = i2 !== -1 ? q.indexOf("③", i2 + 1) : -1;
  const i4 = i3 !== -1 ? q.indexOf("④", i3 + 1) : -1;
  if (i1 >= 5 && i2 > i1 && i3 > i2 && i4 > i3) {
    return q.slice(0, i1).trim();
  }
  return q;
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
        typeof item?.question !== "string" ||
        !Array.isArray(item?.choices) ||
        item.choices.length !== 4 ||
        !item.choices.every((c: unknown) => typeof c === "string" && c.trim().length > 0) ||
        typeof item?.explanation !== "string"
      ) {
        continue;
      }

      const cleanQuestion = stripInlineChoicesFromQuestion(item.question);
      const cleanChoices = item.choices.map((c: string) => stripChoicePrefix(c)) as [
        string,
        string,
        string,
        string,
      ];
      if (!cleanQuestion || cleanChoices.some((c) => !c) || new Set(cleanChoices).size !== 4) {
        continue;
      }

      // 정답 문자열(answer)을 기준으로 인덱스를 결정해 0/1-based 혼동 원천 차단
      let resolvedIndex = -1;
      if (typeof item?.answer === "string" && item.answer.trim().length > 0) {
        const cleanAnswer = stripChoicePrefix(item.answer);
        resolvedIndex = cleanChoices.findIndex((c) => c === cleanAnswer);
        if (resolvedIndex === -1) {
          const norm = (v: string) => v.replace(/\s+/g, "").toLowerCase();
          const target = norm(cleanAnswer);
          resolvedIndex = cleanChoices.findIndex((c) => norm(c) === target);
        }
      } else if (
        typeof item?.answerIndex === "number" &&
        Number.isInteger(item.answerIndex) &&
        item.answerIndex >= 0 &&
        item.answerIndex <= 3
      ) {
        resolvedIndex = item.answerIndex;
      }

      if (resolvedIndex < 0 || resolvedIndex > 3) {
        continue;
      }

      // 보기 순서를 무작위로 섞고 정답 텍스트 기준으로 최종 인덱스 재계산
      const correctText = cleanChoices[resolvedIndex];
      const shuffled = [...cleanChoices];
      for (let j = shuffled.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1));
        [shuffled[j], shuffled[k]] = [shuffled[k], shuffled[j]];
      }
      const finalAnswerIndex = shuffled.indexOf(correctText) as 0 | 1 | 2 | 3;

      valid.push({
        id: `sq-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
        subject: typeof item.subject === "string" ? item.subject : "수능",
        question: cleanQuestion,
        choices: [shuffled[0], shuffled[1], shuffled[2], shuffled[3]],
        answerIndex: finalAnswerIndex,
        hint:
          typeof item.hint === "string" && item.hint.trim().length > 0
            ? item.hint.trim()
            : undefined,
        explanation: item.explanation.trim(),
      });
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
  if (subject === "수학") {
    const shuffled = [...MATH_FALLBACK_QUIZZES].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, 5).map((q) => ({ ...q, id: `${q.id}-${Date.now()}` }));
  }

  const mapSubject: Record<SuneungSubject, string[] | null> = {
    국어: ["국어"],
    영어: ["영단어"],
    수학: null,
    한국사: ["한국사"],
    "탐구·상식": ["상식"],
    "전 과목 종합": null,
  };
  const allowed = mapSubject[subject];
  let pool: GeneratedQuestion[] = allowed
    ? HIGH_SCHOOL_QUIZZES.filter((q) => allowed.includes(q.subject)).map((q) => ({
        id: `${q.id}-${Date.now()}`,
        subject: q.subject === "영단어" ? "영어" : q.subject === "상식" ? "탐구·상식" : q.subject,
        question: q.question,
        choices: q.choices,
        answerIndex: q.answerIndex,
        explanation: q.explanation,
      }))
    : [
        ...HIGH_SCHOOL_QUIZZES.map((q) => ({
          id: `${q.id}-${Date.now()}`,
          subject: q.subject === "영단어" ? "영어" : q.subject === "상식" ? "탐구·상식" : q.subject,
          question: q.question,
          choices: q.choices,
          answerIndex: q.answerIndex,
          explanation: q.explanation,
        })),
        ...MATH_FALLBACK_QUIZZES.map((q) => ({ ...q, id: `${q.id}-${Date.now()}` })),
      ];

  const excludeSet = new Set(excludeList.map((t) => t.slice(0, 24)));
  const fresh = pool.filter((q) => !excludeSet.has(q.question.slice(0, 24)));
  if (fresh.length >= 5) pool = fresh;

  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, 5);
}

export async function POST(req: NextRequest) {
  let subject: SuneungSubject = "전 과목 종합";
  let excludeTopics: string[] = [];

  try {
    const body = await req.json();
    if (
      body.subject === "국어" ||
      body.subject === "영어" ||
      body.subject === "수학" ||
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
        ? "고3 수능 대비(5문제 중 1~2문제는 자신감을 주는 표준(중) 난이도, 나머지 3~4문제는 수능 실전 중상~상 난이도로 자연스럽게 혼합 출제. 수학은 수Ⅰ·수Ⅱ 지수·로그/삼각함수/수열/극한/미적분 단원을 골고루 분산)"
        : "고1 모의고사·수능 기초 심화(5문제 중 1~2문제는 기분 좋게 풀리는 교과 표준(중) 난이도, 나머지 3~4문제는 고1 학력평가·내신 심화 중상 난이도로 자연스럽게 혼합 출제. 수학은 다항식/방정식·부등식/집합·명제/함수/순열·조합 단원을 골고루 분산)";

    const prompt = `출제 대상: ${grade} (${gradeGuide})
출제 과목: ${subject} — ${SUBJECT_GUIDELINES[subject]}
출제 문항 수: 정확히 5문제

[중복 방지] 아래 기존 출제 문구/주제와 겹치지 않는 완전히 새로운 단원·소재·숫자의 문제를 출제하세요:
${excludeTopics.length > 0 ? excludeTopics.join(" / ") : "없음"}

[출제 규칙]
1. 5문제가 모두 어렵지 않도록 반드시 위 난이도 배분(표준 난이도 1~2문제 이상 포함)을 지키고, 1~2번 문제는 비교적 부담 없이 풀 수 있게 배치하세요. 단, 2x+5=13 같은 중학교 1차방정식 수준은 절대 내지 마세요.
2. question에는 문제 지문만 깔끔하게 작성하세요. question 안에 보기 목록(①, ②, ③, ④)을 절대 포함하지 마세요.
3. choices 배열의 각 항목에는 보기 내용만 적고, 앞에 ①②③④, 1., 1), (1) 같은 번호 기호를 절대 붙이지 마세요. 4개 보기는 서로 달라야 합니다.
4. 수학 문제는 LaTeX(\\, ^, \\frac 등)을 절대 쓰지 말고 x², √2, π, 1/2 같은 일반 유니코드로 적고, 5문제의 단원과 숫자가 겹치지 않게 하며, 반드시 계산을 2번 검산해 정답이 100% 정확해야 합니다.
5. explanation에서 먼저 풀이 과정을 검산한 뒤, answer에는 choices 배열 4개 중 정답에 해당하는 항목의 문자열을 토씨 하나 틀리지 않고 그대로 적으세요. (번호가 아니라 보기 텍스트 자체를 적어야 합니다.)
6. hint는 정답 번호나 정답 단어를 직접 알려주지 말고, 학생이 스스로 한 번 더 생각해 볼 수 있도록 핵심 개념·공식·접근 방향·연상 단서만 1문장으로 제시하세요.
7. 아래 JSON 형식으로만 응답하세요.

{
  "questions": [
    {
      "subject": "국어 또는 영어 또는 수학 또는 한국사 또는 탐구·상식",
      "question": "보기 목록이 포함되지 않은 순수 문제 지문",
      "choices": ["번호 없는 보기 내용 1", "번호 없는 보기 내용 2", "번호 없는 보기 내용 3", "번호 없는 보기 내용 4"],
      "explanation": "풀이 과정과 정답인 이유 1~2문장",
      "answer": "choices 중 정답에 해당하는 문자열 그대로",
      "hint": "정답을 직접 말하지 않고 스스로 추론할 수 있게 돕는 생각 힌트 1문장"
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

