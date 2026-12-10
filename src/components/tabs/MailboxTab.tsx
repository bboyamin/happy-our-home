"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCheck,
  Clock,
  Heart,
  Lock,
  Mail,
  Palette,
  PenLine,
  Reply,
  Send,
  X,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import {
  formatRelativeTime,
  formatShortDateTime,
  getKstNow,
  getNextCapsuleFridayYmd,
  getNextFridayNightIso,
  toYmd,
} from "@/lib/dateUtils";
import { MemberId, PostcardItem } from "@/types/family";

const PAPER_STYLES: Record<
  PostcardItem["paperColor"],
  { bg: string; border: string; dot: string; label: string }
> = {
  cream: {
    bg: "bg-[#FFFDF7]",
    border: "border-[#E6D9C5]",
    dot: "bg-[#F3E7D3]",
    label: "크림",
  },
  peach: {
    bg: "bg-[#FDF2EE]",
    border: "border-[#F2CFC4]",
    dot: "bg-[#F5C5B6]",
    label: "복숭아",
  },
  sage: {
    bg: "bg-[#F1F7F0]",
    border: "border-[#C9DEC6]",
    dot: "bg-[#C2DFBE]",
    label: "민트잎",
  },
  butter: {
    bg: "bg-[#FDF8E4]",
    border: "border-[#EEDCA5]",
    dot: "bg-[#F3DF9E]",
    label: "버터",
  },
  sky: {
    bg: "bg-[#F0F6FC]",
    border: "border-[#C8DCF0]",
    dot: "bg-[#BDD8F2]",
    label: "하늘",
  },
};

const QUICK_EMOJIS = ["❤️", "🥰", "🙏", "💪", "😂", "✨"];

function getKstYmdFromIso(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const kst = new Date(d.getTime() + 9 * 60 * 60 * 1000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const day = String(kst.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatDateDividerLabel(ymd: string): string {
  if (!ymd) return "";
  const kstNow = getKstNow();
  const todayYmd = toYmd(kstNow);
  if (ymd === todayYmd) return "오늘";

  const yesterday = new Date(kstNow.getTime() - 24 * 60 * 60 * 1000);
  if (ymd === toYmd(yesterday)) return "어제";

  const [y, m, d] = ymd.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const w = weekdays[dt.getUTCDay()];
  return `${m}월 ${d}일 (${w})`;
}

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
    showToast,
  } = useFamily();

  const [composeOpen, setComposeOpen] = useState(false);
  const [replyTarget, setReplyTarget] = useState<PostcardItem | null>(null);
  const [toId, setToId] = useState<MemberId | "all" | null>(null);
  const [recipientError, setRecipientError] = useState(false);
  const [paperColor, setPaperColor] = useState<PostcardItem["paperColor"]>("peach");
  const [message, setMessage] = useState("");
  const [quickText, setQuickText] = useState("");
  const [sendingQuick, setSendingQuick] = useState(false);
  const [submittingCompose, setSubmittingCompose] = useState(false);
  const [isTimeCapsule, setIsTimeCapsule] = useState(false);
  const [capsuleDate, setCapsuleDate] = useState(() => getNextCapsuleFridayYmd());
  const [capsuleTime, setCapsuleTime] = useState("20:00");
  const [visiblePostcardCount, setVisiblePostcardCount] = useState(8);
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
  const chatFooterRef = useRef<HTMLDivElement | null>(null);
  const quickInputRef = useRef<HTMLInputElement | null>(null);
  const autoScrollUntilRef = useRef<number>(Date.now() + 3500);

  const scrollToChatBottom = (behavior: ScrollBehavior = "smooth") => {
    if (typeof window === "undefined") return;
    if (chatFooterRef.current) {
      chatFooterRef.current.scrollIntoView({ behavior, block: "end" });
    } else {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior });
    }
  };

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
    setVisiblePostcardCount(8);
    setQuickText("");
  }, [currentMemberId]);

  const updateFilterTarget = (next: MemberId | "all") => {
    autoScrollUntilRef.current = Date.now() + 3500;
    setFilterTarget(next);
    setVisiblePostcardCount(8);
    setExpandedReadCardId(null);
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
      autoScrollUntilRef.current = Date.now() + 4000;
      setFilterTarget(target);
      setVisiblePostcardCount(8);
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(`happy_home_mailbox_filter_${currentMemberId}`, target);
        } catch {}
      }
    }
    onConsumeRequestedFilter?.();
  }, [requestedFilter, currentMemberId, onConsumeRequestedFilter]);

  const openNewCompose = (prefillText?: string) => {
    setReplyTarget(null);
    // 1:1 가족 필터를 보고 있을 때는 해당 가족을 자동 선택, 전체 모드에서는 미선택 유지
    setToId(filterTarget === "all" ? null : filterTarget);
    setRecipientError(false);
    setIsTimeCapsule(false);
    setCapsuleDate(getNextCapsuleFridayYmd());
    setCapsuleTime("20:00");
    if (typeof prefillText === "string" && prefillText.trim()) {
      setMessage(prefillText);
      setQuickText("");
    } else {
      setMessage("");
    }
    setComposeOpen(true);
  };

  const openReplyCompose = (card: PostcardItem) => {
    setReplyTarget(card);
    setToId(card.fromId);
    setRecipientError(false);
    setIsTimeCapsule(false);
    setMessage("");
    setComposeOpen(true);
  };

  const closeCompose = () => {
    setComposeOpen(false);
    setReplyTarget(null);
    setRecipientError(false);
  };

  // 나에게 온 엽서, 내가 보낸 엽서, 가족 모두에게 보낸 엽서만 접근 가능
  const accessiblePostcards = useMemo(
    () =>
      postcards.filter(
        (card) =>
          card.toId === "all" ||
          card.toId === currentMemberId ||
          card.fromId === currentMemberId
      ),
    [postcards, currentMemberId]
  );

  // 선택된 가족(1:1 비밀 엽서만) 또는 전체 필터 적용
  const visiblePostcards = useMemo(
    () =>
      filterTarget === "all"
        ? accessiblePostcards
        : accessiblePostcards.filter(
            (card) =>
              (card.fromId === currentMemberId && card.toId === filterTarget) ||
              (card.fromId === filterTarget && card.toId === currentMemberId)
          ),
    [accessiblePostcards, filterTarget, currentMemberId]
  );

  // 최근 N개를 가져와 채팅방처럼 시간순(오래된 글 위 → 최신 글 아래)으로 표시
  const latestSlice = useMemo(
    () => visiblePostcards.slice(0, visiblePostcardCount),
    [visiblePostcards, visiblePostcardCount]
  );
  const chronologicalPostcards = useMemo(() => [...latestSlice].reverse(), [latestSlice]);
  const remainingPostcards = Math.max(0, visiblePostcards.length - latestSlice.length);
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

  const getTotalUnreadAll = () => {
    if (!currentMemberId) return 0;
    const now = Date.now();
    return accessiblePostcards.filter((card) => {
      if (card.fromId === currentMemberId) return false;
      if (card.toId !== "all" && card.toId !== currentMemberId) return false;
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

    for (const card of latestSlice) {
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
      void markPostcardsAsRead(toMark).then((failedIds) => {
        if (!failedIds || failedIds.length === 0) return;
        for (const fid of failedIds) {
          markedReadKeysRef.current.delete(`${currentMemberId}:${fid}`);
        }
      });
    }
  }, [currentMemberId, latestSlice, markPostcardsAsRead]);

  // 대화방 진입·전환·알림 이동·새 쪽지 발송 시(비동기 데이터 갱신 포함) 최신 쪽지 + 입력창까지 하단으로 자동 스크롤
  const latestCardId = chronologicalPostcards[chronologicalPostcards.length - 1]?.id || "";
  useEffect(() => {
    if (Date.now() > autoScrollUntilRef.current) return;
    if (chronologicalPostcards.length === 0) return;
    const t1 = window.setTimeout(() => {
      scrollToChatBottom("smooth");
    }, 80);
    const t2 = window.setTimeout(() => {
      scrollToChatBottom("smooth");
    }, 280);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [filterTarget, latestCardId, chronologicalPostcards.length]);

  const handleSendPostcard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingCompose) return;
    if (!toId) {
      setRecipientError(true);
      showToast("받는 사람을 먼저 선택해 주세요! 💌");
      return;
    }
    if (!message.trim()) return;

    let unlockAt: string | null = null;
    if (isTimeCapsule) {
      const parsed = new Date(`${capsuleDate}T${capsuleTime || "20:00"}:00+09:00`);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        showToast("타임캡슐 개봉 시각은 현재보다 미래 시각으로 선택해 주세요! ⏰");
        return;
      }
      unlockAt = parsed.toISOString();
    }

    setSubmittingCompose(true);
    try {
      autoScrollUntilRef.current = Date.now() + 3500;
      await addPostcard({
        toId,
        paperColor,
        message,
        unlockAt,
      });
      setMessage("");
      setIsTimeCapsule(false);
      setCapsuleDate(getNextCapsuleFridayYmd());
      setCapsuleTime("20:00");
      setReplyTarget(null);
      setComposeOpen(false);
      // 바텀시트가 닫히며 스크롤 잠금이 풀린 직후 최신 쪽지와 하단 입력창이 보이도록 이동
      window.setTimeout(() => {
        scrollToChatBottom("smooth");
      }, 260);
    } finally {
      setSubmittingCompose(false);
    }
  };

  const handleQuickSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (filterTarget === "all" || !quickText.trim() || sendingQuick) return;
    const textToSend = quickText.trim();
    setQuickText("");
    setSendingQuick(true);
    try {
      autoScrollUntilRef.current = Date.now() + 3500;
      await addPostcard({
        toId: filterTarget,
        paperColor,
        message: textToSend,
        unlockAt: null,
      });
      // 연속으로 바로 입력할 수 있도록 입력창 포커스 유지 + 하단(최신 쪽지+입력창) 고정
      requestAnimationFrame(() => {
        quickInputRef.current?.focus({ preventScroll: true });
        scrollToChatBottom("smooth");
      });
      window.setTimeout(() => {
        scrollToChatBottom("smooth");
      }, 220);
    } finally {
      setSendingQuick(false);
    }
  };

  const nowMs = Date.now();
  const activePartner = filterTarget === "all" ? null : getMember(filterTarget);
  const totalUnread = getTotalUnreadAll();

  return (
    <div id="section-postcards" className="space-y-3.5 scroll-mt-28">
      {/* 1. 귀여운 상단 우체통 헤더 + 가족 대화방 선택 바 */}
      <section className="rounded-[24px] bg-[#FFFDF9] border border-[#EAE0D0] p-3.5 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-[#FDECE7] border border-[#F5CFC4] flex items-center justify-center shrink-0">
              <Mail className="w-4.5 h-4.5 text-[#D96B59]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-bold text-[15px] text-[#4A3B2C] truncate leading-tight">
                {activePartner ? `${activePartner.name}님과 1:1 쪽지방` : "우리집 비밀 우체통"}
              </h2>
              <p className="text-[11px] text-[#8F7C68] truncate mt-0.5">
                {activePartner
                  ? `🔒 둘만 볼 수 있는 비밀 쪽지 ${visiblePostcards.length}개`
                  : "가족에게 따뜻한 쪽지나 타임캡슐을 보내보세요 💌"}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openNewCompose()}
            className="px-3.5 py-2 rounded-full bg-[#D97B66] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-xs shrink-0 whitespace-nowrap active:scale-95 transition-transform"
          >
            <PenLine className="w-3.5 h-3.5" />
            쪽지 쓰기
          </button>
        </div>

        {/* 4인 가족 동글동글 아바타 대화방 선택기 */}
        <div className="grid grid-cols-4 gap-2 pt-1 border-t border-dashed border-[#EFE5D8]">
          {/* 전체 방 */}
          <button
            type="button"
            onClick={() => updateFilterTarget("all")}
            className="flex flex-col items-center gap-1.5 py-1 rounded-2xl active:scale-95 transition-transform"
          >
            <div
              className={`relative w-11 h-11 rounded-full flex items-center justify-center text-lg transition-all ${
                filterTarget === "all"
                  ? "bg-[#4A3B2C] text-white ring-2 ring-[#D97B66] ring-offset-2 ring-offset-[#FFFDF9] shadow-xs"
                  : "bg-[#F6EFE4] text-[#6E5C49] border border-[#E5D9C8]"
              }`}
            >
              <span>🏡</span>
              {totalUnread > 0 && (
                <span className="no-scale absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-full bg-[#D96B59] text-white text-[9.5px] font-extrabold leading-none ring-2 ring-[#FFFDF9]">
                  {totalUnread}
                </span>
              )}
            </div>
            <span
              className={`text-[11.5px] leading-none truncate max-w-full ${
                filterTarget === "all"
                  ? "font-extrabold text-[#C95B4A]"
                  : "font-semibold text-[#6E5C49]"
              }`}
            >
              전체
            </span>
          </button>

          {/* 가족 1:1 대화방 */}
          {otherMembers.map((m) => {
            const active = filterTarget === m.id;
            const unreadCount = getUnreadPrivateCountFrom(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => updateFilterTarget(active ? "all" : m.id)}
                className="flex flex-col items-center gap-1.5 py-1 rounded-2xl active:scale-95 transition-transform"
              >
                <div
                  className={`relative rounded-full transition-all ${
                    active
                      ? "ring-2 ring-[#D97B66] ring-offset-2 ring-offset-[#FFFDF9] shadow-xs"
                      : "opacity-90"
                  }`}
                >
                  <AnimalAvatar
                    animalType={m.animalType}
                    avatarUrl={m.avatarUrl}
                    size={44}
                  />
                  {unreadCount > 0 && (
                    <span className="no-scale absolute -top-1 -right-1 inline-flex items-center justify-center min-w-[17px] h-[17px] px-1 rounded-full bg-[#D96B59] text-white text-[9.5px] font-extrabold leading-none ring-2 ring-[#FFFDF9]">
                      {unreadCount}
                    </span>
                  )}
                </div>
                <span
                  className={`text-[11.5px] leading-none truncate max-w-full ${
                    active ? "font-extrabold text-[#C95B4A]" : "font-semibold text-[#6E5C49]"
                  }`}
                >
                  {m.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. 아기자기한 채팅방 본문 캔버스 */}
      <section className="rounded-[26px] bg-[#FAF4E8]/90 border border-[#E7DCCB] shadow-xs overflow-hidden">
        {/* 채팅 메시지 영역 */}
        <div className="p-3.5 sm:p-4 space-y-3 min-h-[260px]">
          {remainingPostcards > 0 && (
            <div className="flex justify-center pb-1">
              <button
                type="button"
                onClick={() => {
                  autoScrollUntilRef.current = 0;
                  setVisiblePostcardCount((c) => c + 8);
                }}
                className="px-4 py-1.5 rounded-full bg-[#FFFDF9] border border-[#E2D4C0] text-[11.5px] font-bold text-[#6E5C49] shadow-2xs active:scale-95 transition-transform"
              >
                이전 쪽지 더 보기 ({remainingPostcards}개) 💌
              </button>
            </div>
          )}

          {visiblePostcards.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2.5">
              <div className="w-14 h-14 mx-auto rounded-full bg-[#FFFDF9] border border-[#EAE0D0] flex items-center justify-center text-2xl shadow-2xs">
                💌
              </div>
              {activePartner ? (
                <>
                  <p className="text-sm font-bold text-[#4A3B2C]">
                    {activePartner.name}님과 첫 비밀 쪽지를 시작해 볼까요?
                  </p>
                  <p className="text-xs text-[#8F7C68]">
                    아래 입력창에 바로 짧은 인사를 남겨보세요!
                  </p>
                </>
              ) : (
                <>
                  <p className="text-sm font-bold text-[#4A3B2C]">아직 도착한 쪽지가 없어요</p>
                  <p className="text-xs text-[#8F7C68]">
                    가족 모두에게, 또는 한 사람에게 따뜻한 비밀 쪽지를 보내보세요!
                  </p>
                </>
              )}
            </div>
          ) : (
            chronologicalPostcards.map((card, index) => {
              const sender = getMember(card.fromId);
              const isMine = card.fromId === currentMemberId;
              const isPrivate = card.toId !== "all";
              const receiverName =
                card.toId === "all" ? "가족 모두" : getMember(card.toId).name;
              const style = PAPER_STYLES[card.paperColor] || PAPER_STYLES.cream;
              const isFutureCapsule =
                Boolean(card.unlockAt) && new Date(card.unlockAt!).getTime() > nowMs;
              const isLocked = isFutureCapsule && !isMine;

              // 날짜 구분선 계산
              const cardYmd = getKstYmdFromIso(card.createdAt);
              const prevYmd =
                index > 0 ? getKstYmdFromIso(chronologicalPostcards[index - 1].createdAt) : "";
              const showDateDivider = cardYmd && cardYmd !== prevYmd;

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
                <React.Fragment key={card.id}>
                  {showDateDivider && (
                    <div className="flex items-center justify-center py-1">
                      <span className="px-3 py-0.5 rounded-full bg-[#EFE6D7] text-[#7D6B58] text-[10.5px] font-bold">
                        {formatDateDividerLabel(cardYmd)}
                      </span>
                    </div>
                  )}

                  <article
                    className={`flex items-start gap-2 ${isMine ? "justify-end" : "justify-start"}`}
                  >
                    {!isMine && (
                      <div className="pt-0.5 shrink-0">
                        <AnimalAvatar
                          animalType={sender.animalType}
                          avatarUrl={sender.avatarUrl}
                          size={34}
                        />
                      </div>
                    )}

                    <div
                      className={`flex flex-col max-w-[82%] min-w-0 ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      {/* 발신/수신 & 비밀·타임캡슐 뱃지 */}
                      <div
                        className={`flex items-center gap-1.5 px-1 mb-1 flex-wrap ${
                          isMine ? "justify-end" : "justify-start"
                        }`}
                      >
                        <span className="text-[11px] font-bold text-[#5C4B3B]">
                          {isMine ? `To. ${receiverName}` : sender.name}
                        </span>
                        {isPrivate ? (
                          <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFF6EC] border border-[#EBD5BC] text-[#8F603E]">
                            🔒 비밀
                          </span>
                        ) : (
                          !isMine && (
                            <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#EFF7EE] border border-[#CCE2C8] text-[#45724B]">
                              🏡 모두에게
                            </span>
                          )
                        )}
                        {card.unlockAt && (
                          <span className="inline-flex items-center gap-0.5 text-[9.5px] font-bold px-1.5 py-0.5 rounded-full bg-[#FFFDF9] border border-[#E2D4C0] text-[#8F6540]">
                            <Clock className="w-2.5 h-2.5" />
                            타임캡슐
                          </span>
                        )}
                      </div>

                      {/* 귀여운 파스텔 말풍선 */}
                      <div
                        className={`px-3.5 py-2.5 border-[1.5px] shadow-2xs ${
                          isLocked
                            ? "bg-[#FFF9EE] border-dashed border-[#DFC496]"
                            : `${style.bg} ${style.border}`
                        } ${
                          isMine
                            ? "rounded-[20px] rounded-tr-[6px]"
                            : "rounded-[20px] rounded-tl-[6px]"
                        }`}
                      >
                        {isLocked ? (
                          <div className="py-1.5 px-1 text-center space-y-1">
                            <p className="inline-flex items-center gap-1 font-hand text-[15px] font-bold text-[#6B4E2E]">
                              <Lock className="w-3.5 h-3.5 text-[#B5823B]" />
                              타임캡슐 봉투가 잠겨 있어요
                            </p>
                            <p className="text-[11px] text-[#8F7C68]">
                              {formatShortDateTime(card.unlockAt!)}에 열려요 ✨
                            </p>
                          </div>
                        ) : (
                          <p className="text-[14px] leading-[1.6] text-[#4A3B2C] whitespace-pre-wrap break-words">
                            {card.message}
                          </p>
                        )}
                        {isMine && isFutureCapsule && card.unlockAt && (
                          <p className="text-[10px] text-[#8F6540] mt-1.5 pt-1 border-t border-dashed border-[#DFD2BF]">
                            🔒 {formatShortDateTime(card.unlockAt)}에 상대방에게 열려요
                          </p>
                        )}
                      </div>

                      {/* 시간 & 읽음 확인 & 공감/답장 버튼 */}
                      <div
                        className={`mt-1 px-1 flex items-center gap-1.5 flex-wrap ${
                          isMine ? "flex-row-reverse" : "flex-row"
                        }`}
                      >
                        <span className="text-[10px] text-[#9E8C79]">
                          {formatRelativeTime(card.createdAt)}
                        </span>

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

                      {/* 읽음 칩 클릭 시 상세 확인 */}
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
                </React.Fragment>
              );
            })
          )}
        </div>

        {/* 채팅방 하단 빠른 입력 바 */}
        <div
          ref={chatFooterRef}
          className="scroll-mb-24 bg-[#FFFDF9] border-t border-[#EAE0D0] p-2.5 sm:p-3 space-y-2"
        >
          {activePartner ? (
            <>
              {/* 귀여운 빠른 이모티콘 칩 */}
              <div className="flex items-center justify-between gap-1.5 px-0.5">
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                  {QUICK_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setQuickText((prev) => `${prev}${emoji}`);
                        quickInputRef.current?.focus({ preventScroll: true });
                      }}
                      className="w-7 h-7 rounded-full bg-[#FAF4E8] hover:bg-[#F3E8D5] border border-[#EAE0D0] text-sm flex items-center justify-center shrink-0 active:scale-90 transition-transform"
                      aria-label={`${emoji} 추가`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => openNewCompose(quickText)}
                  className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAF4E8] border border-[#E5D9C8] text-[10.5px] font-bold text-[#7C6A58] active:scale-95"
                  title="엽서 색상·타임캡슐 설정해서 쓰기"
                >
                  <Palette className="w-3 h-3 text-[#D97B66]" />
                  <span>꾸미기·캡슐</span>
                </button>
              </div>

              {/* 1:1 바로 보내기 입력 폼 */}
              <form onSubmit={handleQuickSend} className="flex items-center gap-2">
                <input
                  ref={quickInputRef}
                  type="text"
                  value={quickText}
                  onChange={(e) => setQuickText(e.target.value)}
                  placeholder={`${activePartner.name}님에게 바로 쪽지 보내기...`}
                  className="flex-1 min-w-0 px-3.5 py-2.5 rounded-full bg-[#FAF5EC] border border-[#E5D9C8] text-[13.5px] text-[#4A3B2C] placeholder:text-[#A69583] focus:outline-none focus:border-[#D97B66]"
                />
                <button
                  type="submit"
                  onMouseDown={(e) => e.preventDefault()}
                  disabled={!quickText.trim() || sendingQuick}
                  className="w-10 h-10 rounded-full bg-[#D97B66] disabled:bg-[#E2D4C0] text-white flex items-center justify-center shrink-0 shadow-xs active:scale-95 transition-all"
                  aria-label="쪽지 보내기"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </>
          ) : (
            <button
              type="button"
              onClick={() => openNewCompose()}
              className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-full bg-[#FAF5EC] border border-[#E5D9C8] text-left active:scale-[0.99] transition-transform"
            >
              <span className="text-[13px] text-[#8F7C68] truncate">
                💌 누구에게 따뜻한 쪽지를 보낼까요?
              </span>
              <span className="shrink-0 px-3 py-1 rounded-full bg-[#D97B66] text-white text-[11px] font-bold">
                쓰기
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 엽서 쓰기 모달 */}
      {composeOpen && (
        <BottomSheet
          onClose={closeCompose}
          onSubmit={handleSendPostcard}
          disabled={submittingCompose}
          sheetClassName="max-h-[88dvh]"
          header={(requestClose) => (
            <div className="flex items-center justify-between px-5 pt-2 pb-2">
              <h3 className="font-bold text-base text-[#4A3B2C]">
                {replyTarget
                  ? `${getMember(replyTarget.fromId).name}에게 답장 쓰기 💌`
                  : "따뜻한 쪽지 쓰기 💌"}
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
          <div className="flex-1 min-h-0 overflow-y-auto px-5 pt-2 modal-bottom-safe space-y-4">
            {/* 답장 대상 원문 미리보기 */}
            {replyTarget && (
              <div className="p-3 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#6E5C49]">
                    <Reply className="w-3 h-3" />
                    {getMember(replyTarget.fromId).name}의 쪽지에 답장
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
                      className={`inline-flex items-center gap-1.5 pl-1.5 pr-3 py-1 rounded-full text-xs font-bold border ${
                        toId === m.id
                          ? "bg-[#D97B66] text-white border-[#D97B66]"
                          : "bg-[#FAF6F0] text-[#5C4B3B] border-[#E2D4C0]"
                      }`}
                    >
                      <AnimalAvatar
                        animalType={m.animalType}
                        avatarUrl={m.avatarUrl}
                        size={20}
                      />
                      <span>{m.name}</span>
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
                    : `🔒 나와 ${getMember(toId).name}, 둘만 볼 수 있는 비밀 쪽지예요`}
                </p>
              )}
            </div>

            {/* 편지지 색 */}
            <div>
              <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">말풍선 색상</label>
              <div className="flex gap-1.5">
                {(Object.keys(PAPER_STYLES) as PostcardItem["paperColor"][]).map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setPaperColor(col)}
                    className={`flex-1 py-1.5 rounded-xl text-xs border-2 inline-flex flex-col items-center gap-1 ${PAPER_STYLES[col].bg} ${
                      paperColor === col ? "border-[#4A3B2C] font-bold" : PAPER_STYLES[col].border
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full ${PAPER_STYLES[col].dot} border border-black/5`} />
                    <span>{PAPER_STYLES[col].label}</span>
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
                  className="w-4 h-4 accent-[#D97B66]"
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
                          min={toYmd(getKstNow())}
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
              disabled={submittingCompose}
              className="w-full py-3 rounded-2xl bg-[#D97B66] disabled:opacity-60 text-white font-bold text-sm shadow-xs active:scale-[0.98]"
            >
              {submittingCompose
                ? "보내는 중..."
                : replyTarget
                ? "답장 보내기 💌"
                : "우체통에 넣기 💌"}
            </button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
