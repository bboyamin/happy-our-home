"use client";

import React, { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, RotateCw, Sparkles, Volume2 } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import type { DailyFlashcardData, FlashcardSubject } from "@/app/api/flashcard/today/route";
import { MemberId } from "@/types/family";

const SUBJECT_STYLES: Record<
  FlashcardSubject,
  {
    emoji: string;
    pill: string;
    frontBg: string;
    backBg: string;
    tipBg: string;
    tape: string;
  }
> = {
  vocab: {
    emoji: "📘",
    pill: "bg-[#DBE8F6] text-[#2F557D]",
    frontBg: "bg-gradient-to-br from-[#F7FBFF] via-[#FFFDF9] to-[#EDF4FC] border-[#C9DDF2]",
    backBg: "bg-gradient-to-br from-[#EFF6FD] to-[#FFFDF9] border-[#BFD6EE]",
    tipBg: "bg-white/85 border-[#D5E3F2]",
    tape: "washi-tape-sky",
  },
  history: {
    emoji: "🏛️",
    pill: "bg-[#FBF0C4] text-[#7D5B1C]",
    frontBg: "bg-gradient-to-br from-[#FFFDF5] via-[#FFFBF0] to-[#FBF1D6] border-[#EBD8A8]",
    backBg: "bg-gradient-to-br from-[#FCF5DF] to-[#FFFDF9] border-[#E7D097]",
    tipBg: "bg-white/85 border-[#EFE0B8]",
    tape: "washi-tape-butter",
  },
  science: {
    emoji: "🔬",
    pill: "bg-[#DCECD9] text-[#35633C]",
    frontBg: "bg-gradient-to-br from-[#F7FCF6] via-[#FFFDF9] to-[#EAF5E8] border-[#C9DEC6]",
    backBg: "bg-gradient-to-br from-[#EDF6EC] to-[#FFFDF9] border-[#BDD7BA]",
    tipBg: "bg-white/85 border-[#D2E4CF]",
    tape: "washi-tape-sage",
  },
};

export function DailyFlashcard() {
  const { currentMemberId, getMember, awardFlashcardBonus, showToast } = useFamily();
  const [card, setCard] = useState<DailyFlashcardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [flipped, setFlipped] = useState(false);
  const [savingComplete, setSavingComplete] = useState(false);
  const [playingAudio, setPlayingAudio] = useState(false);
  const [justCelebrated, setJustCelebrated] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/flashcard/today")
      .then((r) => r.json())
      .then((data) => {
        if (!alive) return;
        if (data?.card) setCard(data.card);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const isCompletedByMe = Boolean(
    card && currentMemberId && card.completedBy.includes(currentMemberId)
  );
  const isChild = currentMemberId === "son" || currentMemberId === "daughter";

  const handlePlayTts = async (e: React.MouseEvent, text: string) => {
    e.stopPropagation();
    if (!text.trim() || playingAudio) return;
    setPlayingAudio(true);
    try {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      const audio = new Audio(`/api/english/tts?text=${encodeURIComponent(text)}`);
      audioRef.current = audio;
      audio.onended = () => setPlayingAudio(false);
      audio.onerror = () => setPlayingAudio(false);
      await audio.play();
    } catch {
      setPlayingAudio(false);
    }
  };

  const handleComplete = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!card || !currentMemberId || isCompletedByMe || savingComplete) return;
    setSavingComplete(true);
    try {
      const res = await fetch("/api/flashcard/today", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cardId: card.id, memberId: currentMemberId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "완료 저장 실패");
      }
      const updatedBy: MemberId[] = Array.isArray(data?.completedBy)
        ? data.completedBy
        : Array.from(new Set([...card.completedBy, currentMemberId]));

      setCard((prev) => (prev ? { ...prev, completedBy: updatedBy } : prev));
      setJustCelebrated(true);
      setTimeout(() => setJustCelebrated(false), 1100);

      if (isChild) {
        const bonus = await awardFlashcardBonus(card.dateYmd, card.subjectLabel);
        if (bonus > 0) {
          showToast(`오늘의 암기 완료! +${bonus}P 적립됐어요 ✨`);
        } else {
          showToast("오늘의 1분 암기 완료! 멋져요 👏");
        }
      } else {
        showToast("오늘의 1분 암기 완료! 👏");
      }
    } catch {
      showToast("완료 저장 중 잠시 오류가 있었어요.");
    } finally {
      setSavingComplete(false);
    }
  };

  if (loading) {
    return (
      <section className="doodle-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#5B84B0]" />
            <h2 className="font-bold text-sm text-[#4A3B2C]">오늘의 1분 암기카드</h2>
          </div>
          <span className="no-scale text-[11px] text-[#9A8875]">AI 출제 중...</span>
        </div>
        <div className="rounded-2xl border border-dashed border-[#E2D4C0] bg-[#FAF6F0] py-7 flex flex-col items-center justify-center gap-2 text-xs text-[#8F7C68]">
          <Loader2 className="w-5 h-5 animate-spin text-[#C98A54]" />
          <span>오늘의 암기카드를 꺼내오는 중이에요...</span>
        </div>
      </section>
    );
  }

  if (!card) return null;

  const style = SUBJECT_STYLES[card.subject] || SUBJECT_STYLES.vocab;
  const shortDate = card.dateYmd.slice(5).replace("-", ".");

  return (
    <section className={`doodle-card washi-tape ${style.tape} p-4 pt-5 space-y-3`}>
      {/* 헤더 */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-sm shrink-0">⚡</span>
          <h2 className="font-bold text-sm text-[#4A3B2C] truncate">오늘의 1분 암기카드</h2>
          <span
            className={`no-scale text-[10px] font-bold px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${style.pill}`}
          >
            {style.emoji} {card.subjectLabel}
          </span>
        </div>
        <span className="font-hand text-sm text-[#8F7C68] shrink-0">{shortDate}</span>
      </div>

      {/* 3D 플립 카드 */}
      <div className="flip-perspective">
        <div
          onClick={() => setFlipped((f) => !f)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") setFlipped((f) => !f);
          }}
          className={`flip-card-inner grid cursor-pointer ${flipped ? "is-flipped" : ""}`}
        >
          {/* 앞면 (문제 / 단어) */}
          <div
            className={`flip-card-face col-start-1 row-start-1 rounded-2xl border-[1.5px] p-5 min-h-[188px] flex flex-col items-center justify-between text-center shadow-xs ${style.frontBg} ${
              flipped ? "pointer-events-none" : ""
            }`}
          >
            <div className="w-full flex items-center justify-between gap-2">
              <span className="no-scale text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/80 border border-[#E5D9C8] text-[#7C6A58]">
                {card.subTag}
              </span>
              {card.subject === "vocab" && (
                <button
                  type="button"
                  onClick={(e) => handlePlayTts(e, card.front)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-[#C9DDF2] text-[11px] font-bold text-[#2F557D] shadow-2xs active:scale-95"
                >
                  <Volume2 className={`w-3.5 h-3.5 ${playingAudio ? "animate-pulse" : ""}`} />
                  발음
                </button>
              )}
            </div>

            <div className="my-3 space-y-1.5 px-1">
              <p
                className={`font-bold text-[#3A2D20] leading-snug break-keep break-words ${
                  card.subject === "vocab" ? "text-2xl tracking-tight" : "text-[17px]"
                }`}
              >
                {card.front}
              </p>
              {card.subHint && (
                <p className="no-scale text-xs text-[#7C6A58]">{card.subHint}</p>
              )}
            </div>

            <div className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8F7C68] bg-white/75 px-3 py-1 rounded-full border border-[#E6D9C5]">
              <RotateCw className="w-3 h-3" />
              카드를 톡 눌러 정답 확인
            </div>
          </div>

          {/* 뒷면 (정답 + 암기 꿀팁 + 완료 버튼) */}
          <div
            className={`flip-card-face flip-card-back col-start-1 row-start-1 rounded-2xl border-[1.5px] p-4 flex flex-col justify-between shadow-xs ${style.backBg} ${
              !flipped ? "pointer-events-none" : ""
            }`}
          >
            {justCelebrated && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                <span className="animate-dday-burst text-2xl mr-4">🎉</span>
                <span className="animate-dday-burst text-xl" style={{ animationDelay: "0.08s" }}>
                  ✨
                </span>
                <span className="animate-dday-burst text-2xl ml-4" style={{ animationDelay: "0.14s" }}>
                  👏
                </span>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="no-scale text-[11px] font-bold text-[#8F7C68] truncate">
                  정답 · {card.front}
                </span>
                <span className="no-scale inline-flex items-center gap-0.5 text-[10px] text-[#9A8875] shrink-0">
                  <RotateCw className="w-3 h-3" />
                  앞면
                </span>
              </div>

              <p className="text-[15px] font-bold text-[#3A2D20] leading-snug break-keep">
                {card.answer}
              </p>

              <div className={`rounded-xl border p-2.5 space-y-1 ${style.tipBg}`}>
                <p className="text-xs text-[#4A3B2C] leading-relaxed break-keep">
                  <span className="font-bold text-[#B86A38]">💡 팁: </span>
                  {card.tip}
                </p>
                {card.exampleEn && (
                  <div className="pt-1 border-t border-dashed border-[#E2D8C8] flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#2F557D] leading-snug">
                        {card.exampleEn}
                      </p>
                      {card.exampleKo && (
                        <p className="no-scale text-[11px] text-[#7C6A58] mt-0.5">
                          {card.exampleKo}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handlePlayTts(e, card.exampleEn!)}
                      className="p-1.5 rounded-full bg-[#EDF4FC] text-[#2F557D] shrink-0 active:scale-95"
                      aria-label="예문 듣기"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="pt-2.5 flex items-center justify-end">
              {isCompletedByMe ? (
                <span className="stamp-badge text-xs text-[#487A51] border-[#5B8C64] bg-[#E5F2E3]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  오늘 암기 완료!
                </span>
              ) : (
                <button
                  type="button"
                  disabled={savingComplete}
                  onClick={handleComplete}
                  className="px-3.5 py-1.5 rounded-full bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold inline-flex items-center gap-1.5 shadow-xs active:scale-95 disabled:opacity-60"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#A8E0B0]" />
                  오늘 암기 완료!
                  {isChild && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#F5C16C] text-[#4A3B2C] text-[10px] font-extrabold">
                      +5P
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 하단: 오늘 암기 완료한 가족 아바타 */}
      <div className="flex items-center justify-between gap-2 pt-0.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          {card.completedBy.length === 0 ? (
            <span className="no-scale text-[11px] text-[#9A8875]">
              아직 아무도 안 외웠어요 · 첫 번째로 도전해 보세요!
            </span>
          ) : (
            <>
              <span className="no-scale text-[11px] text-[#7C6A58] font-medium">암기 완료</span>
              {card.completedBy.map((mid) => {
                const m = getMember(mid);
                return (
                  <span
                    key={mid}
                    className="inline-flex items-center gap-1 pl-0.5 pr-2 py-0.5 rounded-full bg-[#EEF6EC] border border-[#C9DEC6] text-[10px] font-bold text-[#3B6441]"
                  >
                    <AnimalAvatar
                      animalType={m.animalType}
                      avatarUrl={m.avatarUrl}
                      size={18}
                    />
                    {m.name} ✓
                  </span>
                );
              })}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
