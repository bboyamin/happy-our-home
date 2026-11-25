"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, CheckCheck, Heart, Lock, Mail, PenLine, Reply, Send, Sparkles, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { getCurrentQuestion } from "@/data/dailyQuestions";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import { formatRelativeTime, formatShortDateTime, getNextFridayNightIso, getNextFridayYmd } from "@/lib/dateUtils";
import { MemberId, PostcardItem } from "@/types/family";

const PAPER_STYLES: Record<PostcardItem["paperColor"], { bg: string; border: string; label: string }> = {
  cream: { bg: "bg-[#FFFDF7]", border: "border-[#E6D9C5]", label: "크림" },
  peach: { bg: "bg-[#FDF2EE]", border: "border-[#F2CFC4]", label: "복숭아" },
  sage: { bg: "bg-[#F1F7F0]", border: "border-[#C9DEC6]", label: "민트잎" },
  butter: { bg: "bg-[#FDF8E4]", border: "border-[#EEDCA5]", label: "버터" },
  sky: { bg: "bg-[#F0F6FC]", border: "border-[#C8DCF0]", label: "하늘" },
};

interface MailboxTabProps {
  requestedFilter?: { target: MemberId | "all"; ts: number } | null;
  onConsumeRequestedFilter?: () => void;
}

export function MailboxTab({
  requestedFilter,
  onConsumeRequestedFilter,
}: MailboxTabProps = {}) {
  const {
    currentMemberId,
    members,
    getMember,
    postcards,
    addPostcard,
    togglePostcardLike,
    markPostcardsAsRead,
    answers,
    saveQuestionAnswer,
    toggleAnswerHeart,
    showToast,
  } = useFamily();

  const currentQ = getCurrentQuestion();
  const qAnswers = answers.filter((a) => a.questionKey === currentQ.questionKey);
  const myAnswer = qAnswers.find((a) => a.memberId === currentMemberId);

  const [answerDraft, setAnswerDraft] = useState(myAnswer?.answer || "");
  const [editingAnswer, setEditingAnswer] = useState(false);

  // 프로필 전환 또는 질문 교체 시 입력창 상태 초기화
  useEffect(() => {
    setAnswerDraft(myAnswer?.answer || "");
    setEditingAnswer(false);
  }, [currentMemberId, currentQ.questionKey, myAnswer?.answer]);

  const [composeOpen, setComposeOpen] = useState(false);
  const [replyTarget, setReplyTarget] = useState<PostcardItem | null>(null);
  const [toId, setToId] = useState<MemberId | "all" | null>(null);
  const [recipientError, setRecipientError] = useState(false);
  const [paperColor, setPaperColor] = useState<PostcardItem["paperColor"]>("peach");
  const [message, setMessage] = useState("");
  const [isTimeCapsule, setIsTimeCapsule] = useState(false);
  const [capsuleDate, setCapsuleDate] = useState(() => getNextFridayYmd());
  const [capsuleTime, setCapsuleTime] = useState("20:00");
  const [visiblePostcardCount, setVisiblePostcardCount] = useState(5);
  const [filterTarget, setFilterTarget] = useState<MemberId | "all">(() => {
    if (typeof window === "undefined" || !currentMemberId) return "all";
    const saved = localStorage.getItem(`happy_home_mailbox_filter_${currentMemberId}`);
    if (
      saved === "all" ||
      ((saved === "dad" || saved === "mom" || saved === "son" || saved === "daughter") &&
        saved !== currentMemberId)
    ) {
      return saved;
    }
    return "all";
  });
  const [expandedReadCardId, setExpandedReadCardId] = useState<string | null>(null);
  const markedReadKeysRef = useRef<Set<string>>(new Set());

  // 프로필 전환 시 해당 프로필이 마지막으로 선택했던 우체통 필터 복원
  useEffect(() => {
    if (typeof window === "undefined" || !currentMemberId) return;
    const saved = localStorage.getItem(`happy_home_mailbox_filter_${currentMemberId}`);
    if (
      saved === "all" ||
      ((saved === "dad" || saved === "mom" || saved === "son" || saved === "daughter") &&
        saved !== currentMemberId)
    ) {
      setFilterTarget(saved);
    } else {
      setFilterTarget("all");
    }
    setVisiblePostcardCount(5);
  }, [currentMemberId]);

  const updateFilterTarget = (next: MemberId | "all") => {
    setFilterTarget(next);
    setVisiblePostcardCount(5);
    if (typeof window !== "undefined" && currentMemberId) {
      try {
        localStorage.setItem(`happy_home_mailbox_filter_${currentMemberId}`, next);
      } catch {}
    }
  };

  // 알림 클릭으로 특정 가족 1:1 엽서(또는 전체)가 요청된 경우 즉시 해당 대화방으로 전환
  useEffect(() => {
    if (!requestedFilter || !currentMemberId) return;
    const target = requestedFilter.target;
    if (target === "all" || target !== currentMemberId) {
      setFilterTarget(target);
      setVisiblePostcardCount(5);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(`happy_home_mailbox_filter_${currentMemberId}`, target);
        } catch {}
      }
    }
    onConsumeRequestedFilter?.();
  }, [requestedFilter, currentMemberId, onConsumeRequestedFilter]);

  const openNewCompose = () => {
    setReplyTarget(null);
    // 1:1 가족 필터를 보고 있을 때는 해당 가족을 자동 선택, 전체 모드에서는 미선택 유지
    setToId(filterTarget === "all" ? null : filterTarget);
    setRecipientError(false);
    setComposeOpen(true);
  };

  const openReplyCompose = (card: PostcardItem) => {
    setReplyTarget(card);
    setToId(card.fromId);
    setRecipientError(false);
    setIsTimeCapsule(false);
    setComposeOpen(true);
  };

  const closeCompose = () => {
    setComposeOpen(false);
    setReplyTarget(null);
    setRecipientError(false);
  };

  // 나에게 온 엽서, 내가 보낸 엽서, 가족 모두에게 보낸 엽서만 접근 가능
  const accessiblePostcards = postcards.filter(
    (card) =>
      card.toId === "all" ||
      card.toId === currentMemberId ||
      card.fromId === currentMemberId
  );

  // 선택된 가족(1:1 비밀 엽서만) 또는 전체 필터 적용
  const visiblePostcards =
    filterTarget === "all"
      ? accessiblePostcards
      : accessiblePostcards.filter(
          (card) =>
            (card.fromId === currentMemberId && card.toId === filterTarget) ||
            (card.fromId === filterTarget && card.toId === currentMemberId)
        );

  const shownPostcards = visiblePostcards.slice(0, visiblePostcardCount);
  const remainingPostcards = Math.max(0, visiblePostcards.length - shownPostcards.length);
  const otherMembers = members.filter((m) => m.id !== currentMemberId);

  const getUnreadPrivateCountFrom = (memberId: MemberId) => {
    if (!currentMemberId) return 0;
    const now = Date.now();
    return accessiblePostcards.filter((card) => {
      if (card.fromId !== memberId || card.toId !== currentMemberId) return false;
      const isLockedCapsule =
        Boolean(card.unlockAt) && new Date(card.unlockAt!).getTime() > now;
      if (isLockedCapsule) return false;
      const readBySafe = Array.isArray(card.readBy) ? card.readBy : [];
      return !readBySafe.includes(currentMemberId);
    }).length;
  };

  // 우체통에 표시된 엽서 중 내가 받은 미열람 엽서를 자동 읽음 처리 (잠긴 타임캡슐 제외)
  useEffect(() => {
    if (!currentMemberId) return;
    const now = Date.now();
    const toMark: string[] = [];

    for (const card of shownPostcards) {
      if (card.fromId === currentMemberId) continue;
      if (card.toId !== "all" && card.toId !== currentMemberId) continue;
      const isLockedCapsule =
        Boolean(card.unlockAt) && new Date(card.unlockAt!).getTime() > now;
      if (isLockedCapsule) continue;
      if (card.readBy.includes(currentMemberId)) continue;

      const dedupeKey = `${currentMemberId}:${card.id}`;
      if (markedReadKeysRef.current.has(dedupeKey)) continue;
      markedReadKeysRef.current.add(dedupeKey);
      toMark.push(card.id);
    }

    if (toMark.length > 0) {
      void markPostcardsAsRead(toMark);
    }
  }, [currentMemberId, shownPostcards, markPostcardsAsRead]);

  const handleAnswerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!answerDraft.trim()) return;
    await saveQuestionAnswer(currentQ.questionKey, currentQ.questionText, answerDraft);
    setEditingAnswer(false);
  };

  const handleSendPostcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toId) {
      setRecipientError(true);
      showToast("받는 사람을 먼저 선택해 주세요! 💌");
      return;
    }
    if (!message.trim()) return;

    let unlockAt: string | null = null;
    if (isTimeCapsule) {
      const parsed = new Date(`${capsuleDate}T${capsuleTime || "20:00"}:00+09:00`);
      unlockAt = Number.isNaN(parsed.getTime()) ? getNextFridayNightIso() : parsed.toISOString();
    }

    await addPostcard({
      toId,
      paperColor,
      message,
      unlockAt,
    });
    setMessage("");
    setIsTimeCapsule(false);
    setCapsuleDate(getNextFridayYmd());
    setCapsuleTime("20:00");
    setReplyTarget(null);
    setComposeOpen(false);
  };

  const nowMs = Date.now();

  return (
    <div className="space-y-5">
      {/* 1. 4인방 오늘의 질문 */}
      <section className="doodle-card washi-tape washi-tape-sage p-5 pt-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-full bg-[#DCECD9] text-[#35633C]">
            <Sparkles className="w-3.5 h-3.5" />
            우리 가족 오늘의 질문
          </span>
          <span className="text-[11px] text-[#8F7C68]">
            {qAnswers.length} / 4명 참여
          </span>
        </div>

        <h2 className="text-[16px] font-bold text-[#4A3B2C] leading-snug">
          Q. {currentQ.questionText}
        </h2>

        {/* 내 답변 입력 또는 수정 */}
        {!myAnswer || editingAnswer ? (
          <div className="space-y-3">
            <form onSubmit={handleAnswerSubmit} className="space-y-2">
              <textarea
                value={answerDraft}
                onChange={(e) => setAnswerDraft(e.target.value)}
                rows={2}
                placeholder="짧아도 좋아요! 내 생각을 적으면 가족들의 답이 열려요 ✏️"
                className="w-full px-3.5 py-2.5 rounded-2xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#7EA882] resize-none"
              />
              <div className="flex justify-end gap-2">
                {editingAnswer && (
                  <button
                    type="button"
                    onClick={() => setEditingAnswer(false)}
                    className="px-3 py-1.5 rounded-full text-xs text-[#7C6A58]"
                  >
                    취소
                  </button>
                )}
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-full bg-[#5B8C64] text-white text-xs font-bold inline-flex items-center gap-1 active:scale-95"
                >
                  <Send className="w-3.5 h-3.5" />
                  답변 남기기
                </button>
              </div>
            </form>

            {/* 잠금 미리보기: 아직 내가 답을 쓰기 전에도 누가 답했는지 보여줌 */}
            {!myAnswer && (
              <div className="space-y-2 pt-1">
                {members
                  .filter((m) => m.id !== currentMemberId)
                  .map((m) => {
                    const ans = qAnswers.find((a) => a.memberId === m.id);
                    return (
                      <div
                        key={m.id}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border ${
                          ans
                            ? "bg-[#F4F8F2] border-[#CDE0C8]"
                            : "bg-[#FAF6F0]/60 border-dashed border-[#E2D4C0]"
                        }`}
                      >
                        <AnimalAvatar animalType={m.animalType} avatarUrl={m.avatarUrl} size={30} />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#4A3B2C]">{m.name}</span>
                            {ans ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#DCECD9] text-[#35633C]">
                                <Lock className="w-2.5 h-2.5" />
                                답변 완료
                              </span>
                            ) : (
                              <span className="text-[10px] text-[#A69583]">대기 중</span>
                            )}
                          </div>
                          {ans ? (
                            <p className="text-xs text-[#6B806C] mt-0.5">
                              🔒 내 답을 남기면 {m.name}의 답이 열려요!
                            </p>
                          ) : (
                            <p className="text-[11px] text-[#A69583] mt-0.5">
                              아직 답변 기다리는 중...
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {members.map((m) => {
              const ans = qAnswers.find((a) => a.memberId === m.id);
              const isMe = m.id === currentMemberId;
              const liked = ans && currentMemberId ? ans.hearts.includes(currentMemberId) : false;

              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-2.5 p-3 rounded-2xl border ${
                    ans ? "bg-[#FAF6EE] border-[#EAE0D0]" : "bg-[#FAF6F0]/60 border-dashed border-[#E2D4C0]"
                  }`}
                >
                  <AnimalAvatar animalType={m.animalType} avatarUrl={m.avatarUrl} size={34} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#4A3B2C]">{m.name}</span>
                      {isMe && (
                        <button
                          type="button"
                          onClick={() => {
                            setAnswerDraft(ans?.answer || "");
                            setEditingAnswer(true);
                          }}
                          className="text-[11px] text-[#8F7C68] underline"
                        >
                          수정
                        </button>
                      )}
                    </div>
                    {ans ? (
                      <div className="mt-1 flex items-end justify-between gap-2">
                        <p className="text-[13.5px] text-[#4A3B2C] leading-relaxed">{ans.answer}</p>
                        <button
                          type="button"
                          onClick={() => toggleAnswerHeart(ans.id)}
                          className={`shrink-0 inline-flex items-center gap-0.5 text-[11px] px-2 py-0.5 rounded-full border ${
                            liked
                              ? "bg-[#FCE5E3] border-[#F0B4AC] text-[#C95B4A]"
                              : "bg-white border-[#E5D9C8] text-[#9A8875]"
                          }`}
                        >
                          <Heart className={`w-3 h-3 ${liked ? "fill-current" : ""}`} />
                          {ans.hearts.length > 0 && ans.hearts.length}
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-[#A69583] mt-1">아직 답변 기다리는 중...</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 2. 따뜻한 가족 우체통 (엽서 & 금요일 밤 타임캡슐) */}
      <section id="section-postcards" className="space-y-3 scroll-mt-28">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <Mail className="w-4 h-4 text-[#D97B66] shrink-0" />
            <h2 className="font-bold text-sm text-[#4A3B2C] truncate">우리집 우체통</h2>
          </div>
          <button
            type="button"
            onClick={openNewCompose}
            className="px-3.5 py-1.5 rounded-full bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shrink-0 whitespace-nowrap active:scale-95"
          >
            <PenLine className="w-3.5 h-3.5" />
            엽서 쓰기
          </button>
        </div>

        {/* 1:1 가족 사진 필터 바 (전체 / 엄마·태윤·서우 등 1:1 비밀 엽서 모아보기) */}
        <div className="flex items-center gap-1.5 px-0.5 overflow-x-auto no-scrollbar py-0.5">
          <button
            type="button"
            onClick={() => updateFilterTarget("all")}
            className={`shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
              filterTarget === "all"
                ? "bg-[#4A3B2C] text-[#FFFDF9] border-[#4A3B2C] shadow-xs"
                : "bg-[#FFFDF9] text-[#6E5C49] border-[#E5D9C8]"
            }`}
          >
            <span>🏡</span>
            <span>전체</span>
          </button>

          {otherMembers.map((m) => {
            const active = filterTarget === m.id;
            const unreadCount = getUnreadPrivateCountFrom(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => updateFilterTarget(filterTarget === m.id ? "all" : m.id)}
                className={`relative shrink-0 inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                  active
                    ? "bg-[#FDF1EE] text-[#A84E3E] border-[#D97B66] ring-1 ring-[#D97B66] shadow-xs"
                    : "bg-[#FFFDF9] text-[#5C4B3B] border-[#E5D9C8]"
                }`}
              >
                <AnimalAvatar
                  animalType={m.animalType}
                  avatarUrl={m.avatarUrl}
                  size={24}
                />
                <span className="whitespace-nowrap">{m.name}</span>
                {unreadCount > 0 && (
                  <span className="no-scale inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#D96B59] text-white text-[9.5px] font-extrabold leading-none">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* 1:1 필터 활성 안내 배너 */}
        {filterTarget !== "all" && (
          <div className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-[#FDF5F3] border border-[#F2CFC6] text-[11px] text-[#8A4437]">
            <span className="font-bold truncate">
              🔒 {getMember(filterTarget).name}님과 주고받은 1:1 비밀 엽서 ({visiblePostcards.length}개)
            </span>
            <button
              type="button"
              onClick={() => updateFilterTarget("all")}
              className="shrink-0 whitespace-nowrap font-bold underline underline-offset-2 text-[#B85746]"
            >
              전체 보기
            </button>
          </div>
        )}

        <div className="space-y-3">
          {visiblePostcards.length === 0 ? (
            <div className="doodle-card-dashed p-6 text-center space-y-2">
              {filterTarget !== "all" ? (
                <>
                  <p className="text-sm font-bold text-[#5C4B3B]">
                    아직 {getMember(filterTarget).name}님과 주고받은 1:1 엽서가 없어요 💌
                  </p>
                  <button
                    type="button"
                    onClick={openNewCompose}
                    className="mt-1 px-4 py-2 rounded-full bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold active:scale-95"
                  >
                    {getMember(filterTarget).name}님에게 첫 비밀 엽서 쓰기
                  </button>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold text-[#5C4B3B]">아직 도착한 엽서가 없어요 💌</p>
                  <p className="text-xs text-[#9A8875]">
                    가족 모두에게, 또는 한 사람에게 비밀 엽서를 보내보세요!
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              {shownPostcards.map((card) => {
                const sender = getMember(card.fromId);
                const isMine = card.fromId === currentMemberId;
                const isPrivate = card.toId !== "all";
                const receiverName =
                  card.toId === "all" ? "가족 모두" : getMember(card.toId).name;
                const style = PAPER_STYLES[card.paperColor] || PAPER_STYLES.cream;
                const isFutureCapsule =
                  Boolean(card.unlockAt) && new Date(card.unlockAt!).getTime() > nowMs;
                const isLocked = isFutureCapsule && !isMine;
                const liked = currentMemberId ? card.likes.includes(currentMemberId) : false;

                // 읽음 확인 계산 (보낸 사람·받는 사람 모두 확인 가능, 잠긴 타임캡슐은 제외)
                const allMemberIds: MemberId[] = ["dad", "mom", "son", "daughter"];
                const expectedRecipients: MemberId[] =
                  card.toId === "all"
                    ? allMemberIds.filter((id) => id !== card.fromId)
                    : [card.toId];
                const readBySafe = Array.isArray(card.readBy) ? card.readBy : [];
                const readers = expectedRecipients.filter((id) => readBySafe.includes(id));
                const unreadMembers = expectedRecipients.filter((id) => !readBySafe.includes(id));
                const unreadCount = unreadMembers.length;
                const showReadReceipt = !isFutureCapsule;
                const isReadDetailOpen = expandedReadCardId === card.id;

                return (
                  <article
                    key={card.id}
                    className={`flex items-start gap-2 ${isMine ? "justify-end" : "justify-start"}`}
                  >
                    {!isMine && (
                      <div className="pt-0.5 shrink-0">
                        <AnimalAvatar
                          animalType={sender.animalType}
                          avatarUrl={sender.avatarUrl}
                          size={32}
                        />
                      </div>
                    )}

                    <div
                      className={`flex flex-col max-w-[82%] min-w-0 ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      {/* 간결한 발신/수신 라벨 */}
                      <div
                        className={`flex items-center gap-1.5 px-1 mb-1 flex-wrap ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        <span className="text-[11px] font-bold text-[#5C4B3B]">
                          {isMine ? `To. ${receiverName}` : sender.name}
                        </span>
                        {isPrivate ? (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#FAF2E8] border border-[#E6D6C2] text-[#8C6447]">
                            🔒 비밀
                          </span>
                        ) : (
                          !isMine && (
                            <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#F2F6F0] border border-[#D4E3CF] text-[#4E7554]">
                              모두에게
                            </span>
                          )
                        )}
                        {card.unlockAt && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E2D4C0] text-[#8F6540]">
                            <Lock className="w-2.5 h-2.5" />
                            타임캡슐
                          </span>
                        )}
                      </div>

                      {/* 컴팩트 엽서 말풍선 */}
                      <div
                        className={`px-3.5 py-2.5 border-[1.5px] shadow-xs ${style.bg} ${style.border} ${
                          isMine
                            ? "rounded-[18px] rounded-tr-[5px]"
                            : "rounded-[18px] rounded-tl-[5px]"
                        }`}
                      >
                        {isLocked ? (
                          <div className="py-2 px-1 text-center space-y-1">
                            <p className="font-hand text-[15px] font-bold text-[#5C4B3B]">
                              💌 타임캡슐 봉투가 잠겨 있어요
                            </p>
                            <p className="text-[11px] text-[#8F7C68]">
                              {formatShortDateTime(card.unlockAt!)} 개봉
                            </p>
                          </div>
                        ) : (
                          <p className="text-sm leading-[1.6] text-[#4A3B2C] whitespace-pre-wrap break-words">
                            {card.message}
                          </p>
                        )}
                        {isMine && isFutureCapsule && card.unlockAt && (
                          <p className="text-[10px] text-[#8F6540] mt-1.5 pt-1 border-t border-dashed border-[#DFD2BF]">
                            🔒 {formatShortDateTime(card.unlockAt)}에 상대방에게 열려요
                          </p>
                        )}
                      </div>

                      {/* 시간 & 읽음 확인 & 미니 공감/답장 버튼 */}
                      <div
                        className={`mt-1 px-1 flex items-center gap-1.5 flex-wrap ${
                          isMine ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        <span className="text-[10px] text-[#A69583]">
                          {formatRelativeTime(card.createdAt)}
                        </span>

                        {/* 카톡 스타일 읽음 표시 + 읽은 가족 미니 아바타 */}
                        {showReadReceipt && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedReadCardId((prev) => (prev === card.id ? null : card.id))
                            }
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] transition-colors active:scale-95 ${
                              unreadCount === 0
                                ? "bg-[#EEF6EC] border border-[#C9DEC6] text-[#427048] font-bold"
                                : "bg-[#FFF8E6] border border-[#EED9A4] text-[#9A6B1F] font-bold"
                            }`}
                            title="읽음 상태 자세히 보기"
                          >
                            {unreadCount > 0 ? (
                              <>
                                <span>{unreadCount}</span>
                                {!isPrivate && readers.length > 0 && (
                                  <span className="inline-flex items-center -space-x-1 ml-0.5">
                                    {readers.map((rid) => {
                                      const rm = getMember(rid);
                                      return (
                                        <AnimalAvatar
                                          key={rid}
                                          animalType={rm.animalType}
                                          avatarUrl={rm.avatarUrl}
                                          size={15}
                                          className="ring-1 ring-white"
                                        />
                                      );
                                    })}
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                {isPrivate ? (
                                  <Check className="w-3 h-3" />
                                ) : (
                                  <CheckCheck className="w-3 h-3" />
                                )}
                                <span>{isPrivate ? "읽음" : "모두 읽음"}</span>
                              </>
                            )}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => togglePostcardLike(card.id)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] border transition-colors active:scale-95 ${
                            card.likes.length > 0
                              ? "bg-[#FCE5E3] border-[#F0B4AC] text-[#C95B4A] font-bold"
                              : "bg-[#FFFDF9] border-[#E5D9C8] text-[#9A8875]"
                          }`}
                          title={
                            card.likes.length > 0
                              ? `공감: ${card.likes.map((id) => getMember(id).name).join(", ")}`
                              : "공감 누르기"
                          }
                        >
                          <Heart
                            className={`w-3 h-3 ${card.likes.length > 0 ? "fill-current" : ""}`}
                          />
                          {card.likes.length > 0 ? (
                            <>
                              <span className="inline-flex items-center -space-x-1">
                                {card.likes.map((lid) => {
                                  const lm = getMember(lid);
                                  return (
                                    <AnimalAvatar
                                      key={lid}
                                      animalType={lm.animalType}
                                      avatarUrl={lm.avatarUrl}
                                      size={15}
                                      className="ring-1 ring-white"
                                    />
                                  );
                                })}
                              </span>
                              <span>{card.likes.length}</span>
                            </>
                          ) : (
                            <span>공감</span>
                          )}
                        </button>
                        {!isMine && !isLocked && (
                          <button
                            type="button"
                            onClick={() => openReplyCompose(card)}
                            className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[10.5px] border bg-[#FFFDF9] border-[#E5D9C8] text-[#6E5C49] font-medium transition-colors active:scale-95"
                          >
                            <Reply className="w-3 h-3" />
                            답장
                          </button>
                        )}
                      </div>

                      {/* 읽음 칩 클릭 시 상세 확인 (누가 읽고 누가 안 읽었는지) */}
                      {showReadReceipt && isReadDetailOpen && (
                        <div
                          className={`mt-1 px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] border border-[#E6D9C5] text-[10.5px] text-[#6B5B4B] shadow-2xs space-y-0.5 ${
                            isMine ? "text-right" : "text-left"
                          }`}
                        >
                          {readers.length > 0 && (
                            <p className="text-[#427048] font-medium">
                              ✓ 읽음: {readers.map((id) => getMember(id).name).join(", ")}
                            </p>
                          )}
                          {unreadMembers.length > 0 && (
                            <p className="text-[#9A6B1F]">
                              · 아직 안 읽음:{" "}
                              {unreadMembers.map((id) => getMember(id).name).join(", ")}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
              {remainingPostcards > 0 && (
                <button
                  type="button"
                  onClick={() => setVisiblePostcardCount((c) => c + 5)}
                  className="w-full py-2.5 rounded-2xl bg-[#FFFDF9] border border-[#E5D9C8] text-xs font-bold text-[#5C4B3B] active:scale-[0.99]"
                >
                  이전 엽서 더 보기 ({remainingPostcards}개 남음) 💌
                </button>
              )}
            </>
          )}
        </div>
      </section>

      {/* 엽서 쓰기 모달 */}
      {composeOpen && (
        <BottomSheet
          onClose={closeCompose}
          onSubmit={handleSendPostcard}
          header={(requestClose) => (
            <div className="flex items-center justify-between px-5 pt-2 pb-2">
              <h3 className="font-bold text-base text-[#4A3B2C]">
                {replyTarget
                  ? `${getMember(replyTarget.fromId).name}에게 답장 쓰기 💌`
                  : "따뜻한 엽서 쓰기 💌"}
              </h3>
              <button
                type="button"
                onClick={requestClose}
                className="p-1 text-[#7C6A58]"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        >
          <div className="px-5 pt-2 modal-bottom-safe space-y-4">
            {/* 답장 대상 원문 미리보기 */}
            {replyTarget && (
              <div className="p-3 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6E5C49]">
                    <Reply className="w-3 h-3" />
                    {getMember(replyTarget.fromId).name}의 엽서에 답장
                  </span>
                  <button
                    type="button"
                    onClick={() => setReplyTarget(null)}
                    className="text-[11px] text-[#9A8875] px-1"
                    aria-label="답장 원문 닫기"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                <p className="text-xs text-[#6B5B4B] line-clamp-2 leading-relaxed whitespace-pre-wrap break-words">
                  {replyTarget.message}
                </p>
              </div>
            )}

            {/* 받는 사람 */}
            <div>
              <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">
                받는 사람 <span className="text-[#D96B59]">*</span>
              </label>
              <div
                className={`flex flex-wrap gap-1.5 rounded-2xl transition-all ${
                  recipientError && !toId ? "p-2 bg-[#FDF1EE] ring-2 ring-[#D96B59]" : ""
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setToId("all");
                    setRecipientError(false);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                    toId === "all"
                      ? "bg-[#4A3B2C] text-white border-[#4A3B2C]"
                      : "bg-[#FAF6F0] text-[#5C4B3B] border-[#E2D4C0]"
                  }`}
                >
                  🏡 가족 모두
                </button>
                {members
                  .filter((m) => m.id !== currentMemberId)
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setToId(m.id);
                        setRecipientError(false);
                      }}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                        toId === m.id
                          ? "bg-[#4A3B2C] text-white border-[#4A3B2C]"
                          : "bg-[#FAF6F0] text-[#5C4B3B] border-[#E2D4C0]"
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
              </div>
              {recipientError && !toId ? (
                <p className="text-xs font-bold text-[#C95B4A] mt-1.5">
                  ⚠️ 받는 사람을 먼저 선택해 주세요!
                </p>
              ) : (
                <p className="text-[11px] text-[#8F7C68] mt-1.5">
                  {!toId
                    ? "👆 보낼 가족(또는 가족 모두)을 먼저 골라주세요"
                    : toId === "all"
                    ? "🏡 가족 4명 모두의 우체통에 공개돼요"
                    : `🔒 나와 ${getMember(toId).name}, 둘만 볼 수 있는 비밀 엽서예요`}
                </p>
              )}
            </div>

            {/* 편지지 색 */}
            <div>
              <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">엽서 색상</label>
              <div className="flex gap-2">
                {(Object.keys(PAPER_STYLES) as PostcardItem["paperColor"][]).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setPaperColor(col)}
                    className={`flex-1 py-1.5 rounded-xl text-xs border-2 ${PAPER_STYLES[col].bg} ${
                      paperColor === col ? "border-[#4A3B2C] font-bold" : PAPER_STYLES[col].border
                    }`}
                  >
                    {PAPER_STYLES[col].label}
                  </button>
                ))}
              </div>
            </div>

            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              required
              placeholder={
                replyTarget
                  ? `${getMember(replyTarget.fromId).name}에게 보낼 따뜻한 답장을 적어보세요.`
                  : "평소에 쑥스러워 못했던 따뜻한 말 한마디, 응원을 적어보세요."
              }
              className={`w-full p-3.5 rounded-2xl border text-sm text-[#4A3B2C] focus:outline-none resize-none ${PAPER_STYLES[paperColor].bg} ${PAPER_STYLES[paperColor].border}`}
            />

            {/* 타임캡슐 옵션 (날짜 · 시간 직접 지정) */}
            <div className="p-3 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] space-y-2.5">
              <label className="flex items-center justify-between cursor-pointer">
                <div>
                  <p className="text-xs font-bold text-[#4A3B2C]">🔒 타임캡슐로 보내기</p>
                  <p className="text-[11px] text-[#8F7C68]">
                    지정한 날짜·시간까지 봉투가 잠겨 있어요
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={isTimeCapsule}
                  onChange={(e) => setIsTimeCapsule(e.target.checked)}
                  className="w-4 h-4 accent-[#4A3B2C]"
                />
              </label>

              {isTimeCapsule && (
                <div className="pt-2 border-t border-dashed border-[#E2D4C0] space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold text-[#8F7C68] mb-1">
                        열리는 날짜
                      </span>
                      <div className="w-full min-w-0 overflow-hidden rounded-xl border border-[#E2D4C0] bg-[#FFFDF9]">
                        <input
                          type="date"
                          value={capsuleDate}
                          onChange={(e) => setCapsuleDate(e.target.value)}
                          required={isTimeCapsule}
                          className="block w-full min-w-0 max-w-full appearance-none bg-transparent px-2.5 py-2 text-xs text-[#4A3B2C] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="min-w-0">
                      <span className="block text-[10px] font-bold text-[#8F7C68] mb-1">
                        열리는 시간
                      </span>
                      <div className="w-full min-w-0 overflow-hidden rounded-xl border border-[#E2D4C0] bg-[#FFFDF9]">
                        <input
                          type="time"
                          value={capsuleTime}
                          onChange={(e) => setCapsuleTime(e.target.value)}
                          required={isTimeCapsule}
                          className="block w-full min-w-0 max-w-full appearance-none bg-transparent px-2.5 py-2 text-xs text-[#4A3B2C] focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm active:scale-[0.98]"
            >
              {replyTarget ? "답장 보내기 💌" : "우체통에 넣기 💌"}
            </button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
