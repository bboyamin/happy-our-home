"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Coins,
  Gift,
  GraduationCap,
  Lightbulb,
  Loader2,
  Plane,
  RotateCcw,
  Sparkles,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import TravelEnglishPanel from "@/components/TravelEnglishPanel";
import { stopEnglishSpeech } from "@/lib/englishSpeech";
import { formatRelativeTime } from "@/lib/dateUtils";

interface SuneungQuizModalProps {
  onClose: () => void;
  initialParentTab?: "english" | "kids";
}

type SuneungSubject = "전 과목 종합" | "국어" | "영어" | "수학" | "한국사" | "탐구·상식";
type GradeLevel = "고3" | "고1";

interface QuizItem {
  id: string;
  subject: string;
  question: string;
  choices: [string, string, string, string];
  answerIndex: 0 | 1 | 2 | 3;
  hint?: string;
  explanation: string;
}

function cleanChoiceLabel(text: string): string {
  let s = text.trim();
  const prefixRe = /^(?:[①②③④⑤]\s*|(?:\(\s*[1-5]\s*\)|\[\s*[1-5]\s*\]|[1-5]\))\s*|[1-5]\.\s+)/u;
  while (prefixRe.test(s)) {
    s = s.replace(prefixRe, "").trim();
  }
  return s;
}

function cleanQuestionText(question: string): string {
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

function getThinkingHint(q: QuizItem): string {
  if (q.hint && q.hint.trim().length > 0) return q.hint.trim();
  if (q.subject.includes("국어")) {
    return "핵심 개념어나 한자·어휘의 원래 뜻을 먼저 떠올린 뒤, 문맥상 어색한 보기부터 하나씩 지워보세요.";
  }
  if (q.subject.includes("영어")) {
    return "문장의 긍정·부정 흐름과 단어의 어근·접두사 느낌을 떠올리며 가장 자연스러운 보기를 좁혀보세요.";
  }
  if (q.subject.includes("수학")) {
    return "바로 계산하기보다 문제에 쓰인 핵심 공식이나 정의를 먼저 떠올리고, 조건을 차근차근 대입해 보세요.";
  }
  if (q.subject.includes("한국사")) {
    return "어느 시대·왕·단체의 핵심 키워드인지 먼저 떠올린 뒤, 다른 시대에 해당하는 보기를 제외해 보세요.";
  }
  return "교과서 핵심 원리의 원인과 결과를 차분히 연결해 보며 확실히 아닌 보기부터 걸러보세요.";
}

const SUBJECTS: { id: SuneungSubject; label: string; emoji: string; desc: string }[] = [
  { id: "전 과목 종합", label: "전 과목 종합", emoji: "✨", desc: "국·영·수·한·탐구 5문제 믹스" },
  { id: "국어", label: "국어", emoji: "📖", desc: "문법 · 문학 · 어휘 · 추론" },
  { id: "영어", label: "영어", emoji: "🔤", desc: "수능 빈출 어휘 · 어법 · 빈칸" },
  { id: "수학", label: "수학", emoji: "📐", desc: "핵심 개념 · 공식 · 간단한 계산" },
  { id: "한국사", label: "한국사", emoji: "🏛️", desc: "핵심 제도 · 연표 · 근현대사" },
  { id: "탐구·상식", label: "탐구·상식", emoji: "🔬", desc: "사탐 · 과탐 · 시사 핵심 원리" },
];

const REWARDS = [
  {
    id: "cafe",
    cost: 250,
    emoji: "🧋",
    title: "원하는 카페 음료 1잔권",
    description: "주말에 먹고 싶은 카페 음료 아무거나 1잔!",
  },
  {
    id: "dessert",
    cost: 400,
    emoji: "🍰",
    title: "주말 최애 간식 · 디저트권",
    description: "아이스크림·빵·디저트 중 원하는 간식 1회!",
  },
  {
    id: "nightfood",
    cost: 600,
    emoji: "🍗",
    title: "주말 야식 메뉴 결정권",
    description: "이번 주말 가족 야식 메뉴를 내 마음대로!",
  },
  {
    id: "bonus",
    cost: 900,
    emoji: "🎁",
    title: "소소한 용돈 · 선물 보너스권",
    description: "열심히 공부한 나에게 주는 특별 보너스!",
  },
];

const DAILY_CAP = 240;

function getSeenKey(memberId: string) {
  return `happy_home_suneung_seen_${memberId}`;
}

function getWrongKey(memberId: string) {
  return `happy_home_suneung_wrong_${memberId}`;
}

function loadSeenTopics(memberId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getSeenKey(memberId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSeenTopics(memberId: string, questions: QuizItem[]) {
  if (typeof window === "undefined") return;
  try {
    const prev = loadSeenTopics(memberId);
    const added = questions.map((q) => q.question.slice(0, 28));
    const merged = Array.from(new Set([...prev, ...added])).slice(-45);
    localStorage.setItem(getSeenKey(memberId), JSON.stringify(merged));
  } catch {
    // ignore
  }
}

function loadWrongQuestions(memberId: string): QuizItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getWrongKey(memberId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveWrongQuestions(memberId: string, list: QuizItem[]) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getWrongKey(memberId), JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore
  }
}

export default function SuneungQuizModal({
  onClose,
  initialParentTab = "english",
}: SuneungQuizModalProps) {
  const { currentMemberId, currentMember, members, recordQuizRound, redeemQuizReward, showToast } = useFamily();

  const isStudent = currentMemberId === "son" || currentMemberId === "daughter";
  const defaultGrade: GradeLevel = currentMemberId === "daughter" ? "고1" : "고3";

  const [tab, setTab] = useState<"quiz" | "rewards">("quiz");
  const [parentTab, setParentTab] = useState<"english" | "kids">(initialParentTab);
  useEffect(() => {
    setParentTab(initialParentTab);
  }, [initialParentTab]);
  const [grade, setGrade] = useState<GradeLevel>(defaultGrade);
  const [subject, setSubject] = useState<SuneungSubject>("전 과목 종합");
  const [phase, setPhase] = useState<"lobby" | "loading" | "playing" | "result">("lobby");
  const [isReviewMode, setIsReviewMode] = useState(false);

  const [questions, setQuestions] = useState<QuizItem[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [hintOpen, setHintOpen] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [roundResult, setRoundResult] = useState<{
    earnedPoints: number;
    dailyLimitReached: boolean;
  } | null>(null);
  const [wrongBank, setWrongBank] = useState<QuizItem[]>(() =>
    currentMemberId ? loadWrongQuestions(currentMemberId) : []
  );
  const [redeemingId, setRedeemingId] = useState<string | null>(null);

  const choiceLabels = useMemo(() => ["①", "②", "③", "④"], []);

  const myStats = currentMember?.quizStats || {
    points: 0,
    totalEarned: 0,
    totalSolved: 0,
    totalCorrect: 0,
    perfectRounds: 0,
    dailyDate: "",
    dailyEarned: 0,
    recent: [],
  };

  const accuracy =
    myStats.totalSolved > 0
      ? Math.round((myStats.totalCorrect / myStats.totalSolved) * 100)
      : 0;

  const startNewRound = async () => {
    if (!currentMemberId) return;
    setIsReviewMode(false);
    setPhase("loading");
    setSelectedIdx(null);
    setHintOpen(false);
    setCorrectCount(0);
    setQIndex(0);
    setRoundResult(null);

    try {
      const excludeTopics = loadSeenTopics(currentMemberId);
      const res = await fetch("/api/quiz/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject,
          grade,
          excludeTopics,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !Array.isArray(data.questions) || data.questions.length === 0) {
        throw new Error("문제를 불러오지 못했어요.");
      }
      setQuestions(data.questions);
      saveSeenTopics(currentMemberId, data.questions);
      setPhase("playing");
    } catch {
      showToast("문제를 불러오는 중 잠시 오류가 있었어요. 다시 시도해 주세요!");
      setPhase("lobby");
    }
  };

  const startWrongReview = () => {
    if (wrongBank.length === 0) return;
    setIsReviewMode(true);
    setQuestions(wrongBank.slice(0, 5));
    setQIndex(0);
    setSelectedIdx(null);
    setHintOpen(false);
    setCorrectCount(0);
    setRoundResult(null);
    setPhase("playing");
  };

  const activeQ = questions[qIndex];
  const isAnswered = selectedIdx !== null;
  const isCorrect = isAnswered && activeQ && selectedIdx === activeQ.answerIndex;

  const handleSelectChoice = (idx: number) => {
    if (!activeQ || isAnswered || !currentMemberId) return;
    setSelectedIdx(idx);

    if (idx === activeQ.answerIndex) {
      setCorrectCount((c) => c + 1);
      // 오답 노트에 있던 문제를 맞췄으면 오답 노트에서 제거
      if (wrongBank.some((w) => w.question === activeQ.question)) {
        const nextWrong = wrongBank.filter((w) => w.question !== activeQ.question);
        setWrongBank(nextWrong);
        saveWrongQuestions(currentMemberId, nextWrong);
      }
    } else {
      // 틀린 문제는 오답 노트에 자동 저장
      if (!wrongBank.some((w) => w.question === activeQ.question)) {
        const nextWrong = [activeQ, ...wrongBank].slice(0, 30);
        setWrongBank(nextWrong);
        saveWrongQuestions(currentMemberId, nextWrong);
      }
    }
  };

  const [submittingResult, setSubmittingResult] = useState(false);

  const handleNextQuestion = async () => {
    if (submittingResult) return;
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1);
      setSelectedIdx(null);
      setHintOpen(false);
      return;
    }

    // 라운드 완료
    if (isReviewMode) {
      setRoundResult({ earnedPoints: 0, dailyLimitReached: false });
      setPhase("result");
      return;
    }

    setSubmittingResult(true);
    try {
      const res = await recordQuizRound({
        subject,
        grade,
        correct: correctCount,
        total: questions.length,
      });
      setRoundResult(res);
      setPhase("result");
    } finally {
      setSubmittingResult(false);
    }
  };

  const handleRedeem = async (reward: (typeof REWARDS)[number]) => {
    if (redeemingId) return;
    if (!window.confirm(`${reward.cost}P를 사용해 '${reward.title}' 쿠폰을 발급받을까요?`)) {
      return;
    }
    setRedeemingId(reward.id);
    try {
      await redeemQuizReward(reward);
    } finally {
      setRedeemingId(null);
    }
  };

  // ==================== 부모님 전용: 여행 영어 회화 & 자녀 퀴즈 현황 ====================
  if (!isStudent) {
    const children = members.filter((m) => m.id === "son" || m.id === "daughter");
    const handleParentClose = () => {
      stopEnglishSpeech();
      onClose();
    };
    return (
      <div data-readable-modal="true" className="fixed inset-0 z-50 bg-[#FAF6F0] flex flex-col items-center overflow-hidden">
        <div className="w-full max-w-md h-dvh flex flex-col px-4 pt-2 pb-4 header-safe">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-dashed border-[#E4D7C5] shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {parentTab === "english" ? (
                <Plane className="w-5 h-5 text-[#5B8C64] shrink-0" />
              ) : (
                <GraduationCap className="w-5 h-5 text-[#5B8C64] shrink-0" />
              )}
              <h2 className="font-hand text-2xl font-bold text-[#4A3B2C] leading-none pt-0.5 truncate">
                {parentTab === "english" ? "여행 영어 회화" : "우리 아이 수능 퀴즈 현황"}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleParentClose}
              className="w-9 h-9 rounded-full bg-[#4A3B2C] text-[#FFFDF9] flex items-center justify-center shrink-0 active:scale-95"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 부모님 전용 메뉴 전환 탭 */}
          <div className="grid grid-cols-2 gap-1.5 bg-[#EFE7DB] p-1 rounded-2xl mt-3 shrink-0">
            <button
              type="button"
              onClick={() => setParentTab("english")}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                parentTab === "english"
                  ? "bg-[#FFFDF9] text-[#4A3B2C] shadow-xs"
                  : "text-[#7C6A58]"
              }`}
            >
              <Plane className="w-3.5 h-3.5 text-[#5B8C64]" />
              여행 영어 회화
            </button>
            <button
              type="button"
              onClick={() => {
                stopEnglishSpeech();
                setParentTab("kids");
              }}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                parentTab === "kids"
                  ? "bg-[#FFFDF9] text-[#4A3B2C] shadow-xs"
                  : "text-[#7C6A58]"
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5 text-[#D96B59]" />
              아이들 퀴즈 현황
            </button>
          </div>

          <div className="flex-1 overflow-y-auto py-3.5 space-y-4">
            {parentTab === "english" ? (
              <TravelEnglishPanel memberId={currentMemberId || "parent"} />
            ) : (
              <>
                <div className="p-3.5 rounded-2xl bg-[#EEF6EC] border border-[#CDE0C8] text-xs text-[#35633C] leading-relaxed">
                  🎓 <strong>자녀 전용 수능 퀴즈 코너</strong>입니다. 아들(고3)과 딸(고1)이 과목별 5문제를 풀고 모은 포인트로 가족 쿠폰을 획득할 수 있어요!
                </div>

                {children.map((child) => {
                  const st = child.quizStats || {
                    points: 0,
                    totalEarned: 0,
                    totalSolved: 0,
                    totalCorrect: 0,
                    perfectRounds: 0,
                    dailyDate: "",
                    dailyEarned: 0,
                    recent: [],
                  };
                  const acc =
                    st.totalSolved > 0 ? Math.round((st.totalCorrect / st.totalSolved) * 100) : 0;

                  return (
                    <section key={child.id} className="doodle-card p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <AnimalAvatar
                            animalType={child.animalType}
                            avatarUrl={child.avatarUrl}
                            size={42}
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[#4A3B2C] truncate">{child.name}</p>
                            <p className="text-[11px] text-[#8F7C68]">{child.roleLabel}</p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#FBF0C4] text-[#7D5B1C] text-xs font-bold shrink-0">
                          <Coins className="w-3.5 h-3.5" />
                          {st.points.toLocaleString()}P
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div className="p-2 rounded-xl bg-[#FAF6F0] border border-[#EAE0D0]">
                          <p className="text-[10px] text-[#8F7C68]">누적 문제</p>
                          <p className="font-bold text-sm text-[#4A3B2C]">{st.totalSolved}문제</p>
                        </div>
                        <div className="p-2 rounded-xl bg-[#FAF6F0] border border-[#EAE0D0]">
                          <p className="text-[10px] text-[#8F7C68]">평균 정답률</p>
                          <p className="font-bold text-sm text-[#5B8C64]">{acc}%</p>
                        </div>
                        <div className="p-2 rounded-xl bg-[#FAF6F0] border border-[#EAE0D0]">
                          <p className="text-[10px] text-[#8F7C68]">만점 횟수</p>
                          <p className="font-bold text-sm text-[#D96B59]">{st.perfectRounds}회 🏆</p>
                        </div>
                      </div>

                      {st.recent && st.recent.length > 0 ? (
                        <div className="space-y-1.5 pt-1">
                          <p className="text-[11px] font-bold text-[#7C6A58]">최근 도전 기록</p>
                          {st.recent.map((entry, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#EFE6D8]"
                            >
                              <span className="text-[#4A3B2C] font-medium truncate">
                                [{entry.grade}] {entry.subject} ·{" "}
                                <strong
                                  className={
                                    entry.correct === entry.total
                                      ? "text-[#487A51]"
                                      : "text-[#4A3B2C]"
                                  }
                                >
                                  {entry.correct}/{entry.total}
                                </strong>
                              </span>
                              <span className="text-[11px] text-[#9A8875] shrink-0 ml-2">
                                +{entry.earnedPoints}P · {formatRelativeTime(entry.playedAt)}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[#A69583] text-center py-2">
                          아직 도전 기록이 없어요. 곧 첫 퀴즈에 도전할 거예요!
                        </p>
                      )}
                    </section>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ==================== 자녀 전용: 수능 퀴즈 & 보상 교환소 ====================
  return (
    <div data-readable-modal="true" className="fixed inset-0 z-50 bg-[#FAF6F0] flex flex-col items-center overflow-hidden">
      <div className="w-full max-w-md h-dvh flex flex-col px-4 pt-2 pb-4 header-safe">
        {/* 상단 바 */}
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-dashed border-[#E4D7C5] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="w-5 h-5 text-[#5B8C64] shrink-0" />
            <h2 className="font-hand text-2xl font-bold text-[#4A3B2C] leading-none pt-0.5 truncate">
              수능 퀴즈 챌린지
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FBF0C4] border border-[#EBD594] text-[#7D5B1C] text-xs font-bold whitespace-nowrap">
              <Coins className="w-3.5 h-3.5" />
              {myStats.points.toLocaleString()}P
            </span>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-[#4A3B2C] text-[#FFFDF9] flex items-center justify-center active:scale-95"
              aria-label="닫기"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 서브 탭 (퀴즈 진행 중에는 숨김) */}
        {phase !== "playing" && phase !== "loading" && (
          <div className="grid grid-cols-2 gap-1.5 bg-[#EFE7DB] p-1 rounded-2xl mt-3 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab("quiz");
                setPhase("lobby");
              }}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                tab === "quiz"
                  ? "bg-[#FFFDF9] text-[#4A3B2C] shadow-xs"
                  : "text-[#7C6A58]"
              }`}
            >
              <BookOpenCheck className="w-3.5 h-3.5" />
              수능 퀴즈 풀기
            </button>
            <button
              type="button"
              onClick={() => setTab("rewards")}
              className={`py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-all ${
                tab === "rewards"
                  ? "bg-[#FFFDF9] text-[#4A3B2C] shadow-xs"
                  : "text-[#7C6A58]"
              }`}
            >
              <Gift className="w-3.5 h-3.5 text-[#D96B59]" />
              보상 쿠폰 교환소
            </button>
          </div>
        )}

        {/* 본문 영역 */}
        <div className="flex-1 overflow-y-auto py-3.5 space-y-4">
          {/* 1. 보상 교환소 탭 */}
          {tab === "rewards" && (
            <div className="space-y-3.5">
              <div className="doodle-card p-4 bg-gradient-to-br from-[#FFFDF8] to-[#FBF5E6] flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-[#8F6540]">내 보유 퀴즈 포인트</p>
                  <p className="font-hand text-3xl font-bold text-[#4A3B2C] mt-0.5">
                    {myStats.points.toLocaleString()} P
                  </p>
                  <p className="text-[11px] text-[#8F7C68] mt-0.5">
                    교환한 쿠폰은 주말준비 › 쿠폰북에 바로 발급돼요!
                  </p>
                </div>
                <Trophy className="w-10 h-10 text-[#E5A024] shrink-0" />
              </div>

              <div className="space-y-2.5">
                {REWARDS.map((rw) => {
                  const canAfford = myStats.points >= rw.cost;
                  const busy = redeemingId === rw.id;
                  return (
                    <div
                      key={rw.id}
                      className="doodle-card p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] flex items-center justify-center text-2xl shrink-0">
                          {rw.emoji}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#4A3B2C] truncate">{rw.title}</p>
                          <p className="text-[11px] text-[#7C6A58] truncate">{rw.description}</p>
                          <span className="inline-block mt-1 text-[11px] font-bold text-[#B86352]">
                            {rw.cost.toLocaleString()}P 필요
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canAfford || busy}
                        onClick={() => handleRedeem(rw)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 whitespace-nowrap active:scale-95 transition-all ${
                          canAfford
                            ? "bg-[#4A3B2C] text-[#FFFDF9]"
                            : "bg-[#EFE7DB] text-[#A69583] cursor-not-allowed"
                        }`}
                      >
                        {busy ? "발급 중..." : canAfford ? "교환하기" : `${rw.cost - myStats.points}P 부족`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. 퀴즈 로비 */}
          {tab === "quiz" && phase === "lobby" && (
            <div className="space-y-4">
              {/* 내 현황 요약 */}
              <div className="doodle-card p-3.5 grid grid-cols-3 gap-2 text-center">
                <div className="p-2 rounded-xl bg-[#FAF6F0]">
                  <p className="text-[10px] text-[#8F7C68]">오늘 적립</p>
                  <p className="font-bold text-xs text-[#4A3B2C] mt-0.5">
                    {myStats.dailyDate ===
                    new Date(Date.now() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10)
                      ? myStats.dailyEarned
                      : 0}{" "}
                    / {DAILY_CAP}P
                  </p>
                </div>
                <div className="p-2 rounded-xl bg-[#FAF6F0]">
                  <p className="text-[10px] text-[#8F7C68]">평균 정답률</p>
                  <p className="font-bold text-xs text-[#5B8C64] mt-0.5">{accuracy}%</p>
                </div>
                <div className="p-2 rounded-xl bg-[#FAF6F0]">
                  <p className="text-[10px] text-[#8F7C68]">5/5 만점</p>
                  <p className="font-bold text-xs text-[#D96B59] mt-0.5">{myStats.perfectRounds}회 🏆</p>
                </div>
              </div>

              {/* 학년 선택 */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#7C6A58] px-1">학년 선택</p>
                <div className="grid grid-cols-2 gap-2">
                  {(["고3", "고1"] as GradeLevel[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGrade(g)}
                      className={`py-2.5 px-3 rounded-2xl border-2 text-left transition-all ${
                        grade === g
                          ? "bg-[#FDF1EE] border-[#D97B66]"
                          : "bg-[#FFFDF9] border-[#E5D9C8]"
                      }`}
                    >
                      <p className="font-bold text-sm text-[#4A3B2C]">
                        {g === "고3" ? "🔥 고3 수능 대비" : "🌱 고1 모의고사"}
                      </p>
                      <p className="text-[11px] text-[#8F7C68] mt-0.5">
                        {g === "고3" ? "표준 + 실전 혼합 출제" : "교과 표준 + 심화 혼합"}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* 과목 선택 */}
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[#7C6A58] px-1">과목 선택 (1라운드 5문제)</p>
                <div className="grid grid-cols-1 gap-2">
                  {SUBJECTS.map((s) => {
                    const active = subject === s.id;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSubject(s.id)}
                        className={`flex items-center justify-between px-4 py-3 rounded-2xl border-2 text-left transition-all active:scale-[0.99] ${
                          active
                            ? "bg-[#F1F8F0] border-[#5B8C64]"
                            : "bg-[#FFFDF9] border-[#E5D9C8]"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-xl shrink-0">{s.emoji}</span>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-[#4A3B2C]">{s.label}</p>
                            <p className="text-[11px] text-[#8F7C68] truncate">{s.desc}</p>
                          </div>
                        </div>
                        {active && <CheckCircle2 className="w-5 h-5 text-[#5B8C64] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 시작 & 오답 복습 버튼 */}
              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  onClick={startNewRound}
                  className="w-full py-3.5 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm inline-flex items-center justify-center gap-2 shadow-md active:scale-[0.98]"
                >
                  <Sparkles className="w-4 h-4 text-[#F5B971]" />
                  [{grade}] {subject} 5문제 도전하기
                </button>
                <p className="text-center text-[11px] text-[#8F7C68]">
                  정답 1개 +15P · 4/5 보너스 +15P · <strong>5/5 만점 보너스 +45P (총 120P!)</strong>
                </p>

                {wrongBank.length > 0 && (
                  <button
                    type="button"
                    onClick={startWrongReview}
                    className="w-full py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E2D4C0] text-xs font-bold text-[#7C6A58] inline-flex items-center justify-center gap-1.5 active:scale-[0.99]"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#D96B59]" />
                    오답 노트 다시 풀기 ({wrongBank.length}문제 저장됨)
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 3. 문제 출제 로딩 (AI 문구 노출 없음) */}
          {tab === "quiz" && phase === "loading" && (
            <div className="h-full flex flex-col items-center justify-center py-16 text-center space-y-3">
              <Loader2 className="w-9 h-9 animate-spin text-[#5B8C64]" />
              <p className="font-bold text-base text-[#4A3B2C]">
                [{grade}] {subject} 문제를 준비하고 있어요
              </p>
              <p className="text-xs text-[#8F7C68]">
                이전에 풀었던 문제와 겹치지 않는 새 5문제를 고르는 중이에요...
              </p>
            </div>
          )}

          {/* 4. 퀴즈 풀기 진행 중 */}
          {tab === "quiz" && phase === "playing" && activeQ && (
            <div className="space-y-4">
              {/* 진행 바 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-[#7C6A58]">
                  <span>
                    {isReviewMode ? "📕 오답 복습" : `[${grade}] ${activeQ.subject}`}
                  </span>
                  <span>
                    {qIndex + 1} / {questions.length}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-[#EAE0D0] overflow-hidden">
                  <div
                    className="h-full bg-[#5B8C64] rounded-full transition-all duration-300"
                    style={{ width: `${((qIndex + 1) / questions.length) * 100}%` }}
                  />
                </div>
              </div>

              {/* 문제 카드 */}
              <div className="doodle-card p-4 space-y-3.5">
                <p className="text-[15px] font-bold text-[#3B2E22] leading-relaxed whitespace-pre-wrap">
                  Q{qIndex + 1}. {cleanQuestionText(activeQ.question)}
                </p>

                <div className="space-y-2">
                  {activeQ.choices.map((choice, idx) => {
                    const cleanedChoice = cleanChoiceLabel(choice);
                    let style =
                      "bg-[#FAF6F0] border-[#E5D9C8] text-[#4A3B2C] hover:border-[#C98A54]";
                    if (isAnswered) {
                      if (idx === activeQ.answerIndex) {
                        style = "bg-[#E8F5E6] border-[#5B8C64] text-[#2F5B36] font-bold";
                      } else if (idx === selectedIdx) {
                        style = "bg-[#FDF0ED] border-[#D96B59] text-[#A84334]";
                      } else {
                        style = "bg-[#FAF6F0]/60 border-[#EAE0D0] text-[#A69583]";
                      }
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectChoice(idx)}
                        className={`w-full px-3.5 py-3 rounded-2xl border-2 text-left text-[13.5px] leading-snug flex items-start gap-2.5 transition-all active:scale-[0.99] ${style}`}
                      >
                        <span className="font-bold shrink-0">{choiceLabels[idx]}</span>
                        <span className="flex-1">{cleanedChoice}</span>
                        {isAnswered && idx === activeQ.answerIndex && (
                          <CheckCircle2 className="w-4 h-4 text-[#487A51] shrink-0 mt-0.5" />
                        )}
                        {isAnswered && idx === selectedIdx && idx !== activeQ.answerIndex && (
                          <XCircle className="w-4 h-4 text-[#D96B59] shrink-0 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {!isAnswered && (
                  <div className="pt-0.5">
                    {!hintOpen ? (
                      <button
                        type="button"
                        onClick={() => setHintOpen(true)}
                        className="w-full py-2.5 px-3 rounded-2xl bg-[#FDF8E4] border border-dashed border-[#E6CE8A] text-[#84621D] text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-[#D89A1E]" />
                        도저히 모르겠다면? 생각 힌트 보기
                      </button>
                    ) : (
                      <div className="p-3.5 rounded-2xl bg-[#FDF8E4] border border-[#EBD89B] text-[#6E5015] space-y-1 animate-pop-in">
                        <p className="text-xs font-bold inline-flex items-center gap-1 text-[#8A6416]">
                          <Lightbulb className="w-3.5 h-3.5 text-[#D89A1E]" />
                          한 번 더 생각해 보세요!
                        </p>
                        <p className="text-xs leading-relaxed">
                          {getThinkingHint(activeQ)}
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {isAnswered && (
                  <div
                    className={`p-3.5 rounded-2xl border space-y-1 animate-pop-in ${
                      isCorrect
                        ? "bg-[#F1F8F0] border-[#C5DFC1] text-[#35633C]"
                        : "bg-[#FDF2EE] border-[#F0CFC7] text-[#9A4234]"
                    }`}
                  >
                    <p className="text-xs font-bold">
                      {isCorrect ? "정답이에요! 👏" : "오답 노트에 자동 저장됐어요!"}
                    </p>
                    <p className="text-xs leading-relaxed opacity-90">{activeQ.explanation}</p>
                  </div>
                )}
              </div>

              {isAnswered && (
                <button
                  type="button"
                  disabled={submittingResult}
                  onClick={handleNextQuestion}
                  className="w-full py-3.5 rounded-2xl bg-[#4A3B2C] disabled:opacity-60 text-[#FFFDF9] font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-md active:scale-[0.98]"
                >
                  {qIndex + 1 < questions.length ? (
                    <>
                      다음 문제 ({qIndex + 2}/{questions.length})
                      <ArrowRight className="w-4 h-4" />
                    </>
                  ) : (
                    <>
                      {submittingResult ? "채점 중..." : "결과 확인하기"}
                      <Award className="w-4 h-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          )}

          {/* 5. 라운드 결과 화면 */}
          {tab === "quiz" && phase === "result" && roundResult && (
            <div className="doodle-card p-6 text-center space-y-4 animate-pop-in">
              <div className="text-5xl">
                {correctCount === questions.length ? "🏆" : correctCount >= 4 ? "🌟" : "👏"}
              </div>
              <div className="space-y-1">
                <h3 className="font-hand text-3xl font-bold text-[#4A3B2C]">
                  {correctCount === questions.length
                    ? "완벽한 만점이에요!"
                    : correctCount >= 4
                    ? "정말 잘했어요!"
                    : "수고했어요!"}
                </h3>
                <p className="text-sm font-bold text-[#5B8C64]">
                  {questions.length}문제 중 {correctCount}문제 정답
                </p>
              </div>

              {!isReviewMode && (
                <div className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#EAE0D0] space-y-1">
                  <p className="text-xs text-[#8F7C68]">이번 라운드 획득 포인트</p>
                  <p className="font-hand text-3xl font-bold text-[#C98A54]">
                    +{roundResult.earnedPoints} P
                  </p>
                  {roundResult.dailyLimitReached && (
                    <p className="text-[11px] text-[#B86352]">
                      오늘 최대 적립 한도({DAILY_CAP}P)에 도달했어요! 내일 또 적립할 수 있어요.
                    </p>
                  )}
                  {correctCount === questions.length && (
                    <p className="text-[11px] font-bold text-[#487A51] pt-1">
                      🎉 부모님께 만점 축하 알림이 전송됐어요!
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPhase("lobby")}
                  className="py-3 rounded-2xl bg-[#FAF6F0] border border-[#DCCBB5] text-xs font-bold text-[#4A3B2C] active:scale-95"
                >
                  다른 과목 도전
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("rewards");
                    setPhase("lobby");
                  }}
                  className="py-3 rounded-2xl bg-[#D96B59] text-white text-xs font-bold inline-flex items-center justify-center gap-1 active:scale-95"
                >
                  <Gift className="w-3.5 h-3.5" />
                  보상 교환소 가기
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

