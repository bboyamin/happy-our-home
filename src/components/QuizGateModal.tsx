"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, CheckCircle2, Flame, GraduationCap, RotateCcw, Sparkles, X, XCircle } from "lucide-react";
import { HIGH_SCHOOL_QUIZZES, QuizQuestion, QuizSubject } from "@/data/highSchoolQuizzes";

interface QuizGateModalProps {
  onPass: () => void;
  onClose: () => void;
}

const SOLVED_KEY = "happy_home_quiz_solved_v1";
const REQUIRED_STREAK = 3;

const SUBJECT_BADGE: Record<QuizSubject, string> = {
  국어: "bg-[#FADCD5] text-[#8A3F32]",
  영단어: "bg-[#DBE8F6] text-[#2F557D]",
  한국사: "bg-[#FBF0C4] text-[#7D5B1C]",
  상식: "bg-[#E8E0F4] text-[#57417B]",
};

function loadSolvedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(SOLVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSolvedId(id: string) {
  if (typeof window === "undefined") return;
  try {
    const prev = loadSolvedIds();
    const next = Array.from(new Set([...prev, id]));
    // 80문제 모두 다 풀었으면 리셋해서 다시 순환
    if (next.length >= HIGH_SCHOOL_QUIZZES.length) {
      localStorage.setItem(SOLVED_KEY, JSON.stringify([]));
    } else {
      localStorage.setItem(SOLVED_KEY, JSON.stringify(next));
    }
  } catch {
    // ignore
  }
}

function pickNextQuestion(excludeIds: Set<string>, lastSubject?: QuizSubject): QuizQuestion {
  const solved = new Set(loadSolvedIds());

  // 1순위: 아직 안 풀었고, 이번 세션에서도 안 나온 문제 (+ 직전과 다른 과목 우선)
  let candidates = HIGH_SCHOOL_QUIZZES.filter(
    (q) => !solved.has(q.id) && !excludeIds.has(q.id)
  );
  if (candidates.length === 0) {
    candidates = HIGH_SCHOOL_QUIZZES.filter((q) => !excludeIds.has(q.id));
  }
  if (candidates.length === 0) {
    candidates = HIGH_SCHOOL_QUIZZES;
  }

  if (lastSubject) {
    const diffSubject = candidates.filter((q) => q.subject !== lastSubject);
    if (diffSubject.length > 0) {
      candidates = diffSubject;
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

export default function QuizGateModal({ onPass, onClose }: QuizGateModalProps) {
  const [seenIds, setSeenIds] = useState<Set<string>>(() => new Set());
  const [current, setCurrent] = useState<QuizQuestion>(() => pickNextQuestion(new Set()));
  const [streak, setStreak] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [justReset, setJustReset] = useState(false);

  const isAnswered = selectedIdx !== null;
  const isCorrect = isAnswered && selectedIdx === current.answerIndex;
  const isPassedAll = isCorrect && streak >= REQUIRED_STREAK;

  const choiceLabels = useMemo(() => ["①", "②", "③", "④"], []);

  const handleSelect = (idx: number) => {
    if (isAnswered) return;
    setSelectedIdx(idx);
    const nextSeen = new Set(seenIds);
    nextSeen.add(current.id);
    setSeenIds(nextSeen);

    if (idx === current.answerIndex) {
      saveSolvedId(current.id);
      setStreak((s) => s + 1);
      setJustReset(false);
    } else {
      setStreak(0);
      setJustReset(true);
    }
  };

  const handleNext = () => {
    if (isPassedAll) {
      onPass();
      return;
    }
    const nextQ = pickNextQuestion(seenIds, current.subject);
    setCurrent(nextQ);
    setSelectedIdx(null);
    setJustReset(false);
  };

  return (
    <div className="fixed inset-0 z-[90] bg-[#2C2219]/70 backdrop-blur-[2px] flex items-center justify-center p-4">
      <div className="animate-pop-in w-full max-w-md bg-[#FFFDF9] rounded-[28px] border-2 border-[#E5D9C8] shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-[#FAF4E8] border-b border-dashed border-[#E6D9C5] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <GraduationCap className="w-5 h-5 text-[#C98A54] shrink-0" />
            <div className="min-w-0">
              <h3 className="font-bold text-sm text-[#4A3B2C] truncate">
                다시 도전 퀴즈 관문
              </h3>
              <p className="text-[11px] text-[#8F7C68]">
                3문제 연속 정답이면 새 게임이 열려요!
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-[#EFE5D5] text-[#7C6A58] shrink-0"
            aria-label="닫기"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3연속 진행 바 */}
        <div className="px-5 pt-4 pb-2 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <Flame
              className={`w-4 h-4 ${
                streak > 0 ? "text-[#D96B59] fill-[#F4B8AC]" : "text-[#C9B79E]"
              }`}
            />
            <span className="text-xs font-bold text-[#4A3B2C]">
              연속 정답 {streak} / {REQUIRED_STREAK}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {[0, 1, 2].map((i) => {
              const filled = i < streak;
              return (
                <div
                  key={i}
                  className={`w-8 h-2.5 rounded-full transition-all ${
                    filled
                      ? "bg-[#5B8C64] scale-105"
                      : justReset
                      ? "bg-[#F4C4BC]"
                      : "bg-[#EAE0D0]"
                  }`}
                />
              );
            })}
          </div>
        </div>

        {/* 문제 & 4지선다 */}
        <div className="overflow-y-auto px-5 py-3 space-y-3.5">
          <div className="space-y-2">
            <span
              className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                SUBJECT_BADGE[current.subject]
              }`}
            >
              {current.subject}
            </span>
            <p className="text-[15px] font-bold text-[#3B2E22] leading-relaxed">
              Q. {current.question}
            </p>
          </div>

          <div className="space-y-2">
            {current.choices.map((choice, idx) => {
              let btnStyle =
                "bg-[#FAF6F0] border-[#E5D9C8] text-[#4A3B2C] hover:border-[#C98A54]";
              if (isAnswered) {
                if (idx === current.answerIndex) {
                  btnStyle = "bg-[#E8F5E6] border-[#5B8C64] text-[#2F5B36] font-bold";
                } else if (idx === selectedIdx) {
                  btnStyle = "bg-[#FDF0ED] border-[#D96B59] text-[#A84334]";
                } else {
                  btnStyle = "bg-[#FAF6F0]/60 border-[#EAE0D0] text-[#A69583]";
                }
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={isAnswered}
                  onClick={() => handleSelect(idx)}
                  className={`w-full px-3.5 py-3 rounded-2xl border-2 text-left text-[13.5px] leading-snug flex items-start gap-2.5 transition-all active:scale-[0.99] ${btnStyle}`}
                >
                  <span className="font-bold shrink-0">{choiceLabels[idx]}</span>
                  <span className="flex-1">{choice}</span>
                  {isAnswered && idx === current.answerIndex && (
                    <CheckCircle2 className="w-4 h-4 text-[#487A51] shrink-0 mt-0.5" />
                  )}
                  {isAnswered && idx === selectedIdx && idx !== current.answerIndex && (
                    <XCircle className="w-4 h-4 text-[#D96B59] shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>

          {/* 정답/오답 피드백 & 1줄 해설 */}
          {isAnswered && (
            <div
              className={`p-3.5 rounded-2xl border space-y-1 animate-pop-in ${
                isCorrect
                  ? "bg-[#F1F8F0] border-[#C5DFC1] text-[#35633C]"
                  : "bg-[#FDF2EE] border-[#F0CFC7] text-[#9A4234]"
              }`}
            >
              <p className="text-xs font-bold">
                {isPassedAll
                  ? "🎉 대단해요! 3문제 연속 정답 성공!"
                  : isCorrect
                  ? `정답이에요! (${streak}/${REQUIRED_STREAK} 연속 성공)`
                  : "아쉬워요! 연속 정답이 0으로 초기화됐어요 😅"}
              </p>
              <p className="text-xs leading-relaxed opacity-90">{current.explanation}</p>
            </div>
          )}
        </div>

        {/* 하단 액션 버튼 */}
        {isAnswered && (
          <div className="px-5 pt-3 pb-4 border-t border-[#E6D9C5] bg-[#FAF6F0] shrink-0">
            <button
              type="button"
              onClick={handleNext}
              className={`w-full py-3 rounded-2xl font-bold text-sm inline-flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] ${
                isPassedAll
                  ? "bg-[#5B8C64] text-white"
                  : isCorrect
                  ? "bg-[#4A3B2C] text-[#FFFDF9]"
                  : "bg-[#D96B59] text-white"
              }`}
            >
              {isPassedAll ? (
                <>
                  <Sparkles className="w-4 h-4" />
                  새 게임 시작하기 🎮
                </>
              ) : isCorrect ? (
                <>
                  다음 문제 도전 ({streak + 1}/{REQUIRED_STREAK})
                  <ArrowRight className="w-4 h-4" />
                </>
              ) : (
                <>
                  <RotateCcw className="w-4 h-4" />
                  처음부터 다시 도전하기
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
