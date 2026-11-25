"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Check, ChevronDown, ChevronUp, Heart, HeartHandshake, Plus, Send, Sparkles, Trash2, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { DailyVerseCard } from "@/components/DailyVerseCard";
import { DailyFlashcard } from "@/components/DailyFlashcard";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import EmojiPickerButton from "@/components/EmojiPickerButton";
import { calculateDday, formatRelativeTime, getKstNow, toYmd } from "@/lib/dateUtils";
import { FamilyMember, MemberId, SpecialDday } from "@/types/family";

interface HomeTabProps {
  onOpenProfileEdit: () => void;
}

const DDAY_EMOJIS = [
  "🎉", "🎂", "✈️", "📚", "📝", "🏫",
  "🏡", "🎓", "💐", "🎁", "🏕️", "🍽️",
  "⚽", "🎵", "🚗", "❤️", "🌟", "🙏",
];

const POKE_EMOJIS = [
  "🤗", "🥰", "❤️", "💕", "💐", "🌸",
  "🍀", "🍫", "☕", "🍓", "🍰", "🔥",
  "💪", "🎉", "🌟", "🥹", "😊", "🙏",
];

function getPokeActions(fromId: MemberId | null, toId: MemberId): { emoji: string; label: string }[] {
  const isFromParent = fromId === "dad" || fromId === "mom";
  const isToParent = toId === "dad" || toId === "mom";
  const isFromChild = fromId === "son" || fromId === "daughter";
  const isToChild = toId === "son" || toId === "daughter";

  // 부모 → 자녀
  if (isFromParent && isToChild) {
    return [
      { emoji: "🤗", label: "꼭 안아주기" },
      { emoji: "🍫", label: "당 충전 보내기" },
      { emoji: "🍀", label: "오늘도 힘내!" },
      { emoji: "❤️", label: "많이 사랑해" },
      { emoji: "🚗", label: "주말 픽업 대기중" },
      { emoji: "🍲", label: "주말에 맛있는 거 해줄게" },
      { emoji: "🙏", label: "오늘도 기도하고 있어" },
    ];
  }

  // 자녀 → 부모
  if (isFromChild && isToParent) {
    return [
      { emoji: "❤️", label: "사랑해요 꾹!" },
      { emoji: "💐", label: "오늘도 고생 많으세요" },
      { emoji: "🏠", label: "집에 빨리 가고 싶어요" },
      { emoji: "😋", label: "주말에 맛있는 거 해주세요" },
      { emoji: "💆", label: "주말에 안마 해드릴게요" },
      { emoji: "☕", label: "커피 한 잔 하고 쉬세요" },
      { emoji: "🥹", label: "보고 싶어요!" },
    ];
  }

  // 부부끼리 (아빠 ↔ 엄마)
  if (isFromParent && isToParent) {
    return [
      { emoji: "❤️", label: "여보 사랑해" },
      { emoji: "🥰", label: "오늘도 수고했어, 꼭 안아줄게" },
      { emoji: "☕", label: "커피 한 잔 같이 할래?" },
      { emoji: "🍽️", label: "오늘 저녁 맛있는 거 먹자" },
      { emoji: "👍", label: "역시 당신이 최고야!" },
      { emoji: "🌙", label: "퇴근하고 얼른 봐요" },
    ];
  }

  // 남매끼리 (아들 ↔ 딸)
  if (isFromChild && isToChild) {
    return [
      { emoji: "🔥", label: "오늘도 열공 파이팅!" },
      { emoji: "🍫", label: "간식 좀 나눠줘~" },
      { emoji: "🎮", label: "주말에 같이 놀자!" },
      { emoji: "🍀", label: "기숙사 생활 힘내라!" },
      { emoji: "🫶", label: fromId === "son" ? "그래도 내 동생 최고" : "그래도 우리 오빠 최고" },
      { emoji: "😆", label: "오늘 학교 어땠어?" },
    ];
  }

  return [
    { emoji: "🤗", label: "꼭 안아주기" },
    { emoji: "🍀", label: "오늘도 힘내!" },
    { emoji: "❤️", label: "많이 사랑해" },
  ];
}

const BUBBLE_STYLES = [
  "bg-[#FDF1EE] border-[#F2CFC6] text-[#7A3F32]",
  "bg-[#FBF5E2] border-[#ECD9A6] text-[#73561E]",
  "bg-[#EEF6EC] border-[#C9DEC6] text-[#3B6441]",
  "bg-[#EEF4FB] border-[#C7DCF0] text-[#355577]",
  "bg-[#F4EFFB] border-[#D8CBEB] text-[#554175]",
];

const DDAY_CARD_THEMES = [
  {
    card: "bg-gradient-to-br from-[#FFFDF7] to-[#FDF2EE] border-[#F1CFC6]",
    badge: "bg-[#DF7E6D] text-white",
    bar: "bg-[#E89888]",
    track: "bg-[#F7DFD9]",
    accent: "text-[#B85746]",
  },
  {
    card: "bg-gradient-to-br from-[#FFFDF7] to-[#FBF4DF] border-[#EBD8A8]",
    badge: "bg-[#D99B3E] text-white",
    bar: "bg-[#E8B663]",
    track: "bg-[#F5E7C1]",
    accent: "text-[#8A621B]",
  },
  {
    card: "bg-gradient-to-br from-[#FFFDF7] to-[#EFF7EE] border-[#CBE0C8]",
    badge: "bg-[#5B8C64] text-white",
    bar: "bg-[#7CAE85]",
    track: "bg-[#DCECD9]",
    accent: "text-[#3B6944]",
  },
  {
    card: "bg-gradient-to-br from-[#FFFDF7] to-[#EFF5FC] border-[#C9DEF2]",
    badge: "bg-[#5B84B0] text-white",
    bar: "bg-[#7FA6CF]",
    track: "bg-[#DBE8F6]",
    accent: "text-[#365B82]",
  },
  {
    card: "bg-gradient-to-br from-[#FFFDF7] to-[#F4EFFB] border-[#D9CCEC]",
    badge: "bg-[#846CB0] text-white",
    bar: "bg-[#A38DC9]",
    track: "bg-[#E8E0F4]",
    accent: "text-[#58427D]",
  },
];

function getDdayCountdownCopy(days: number): string {
  if (days === 0) return "바로 오늘이에요! 🎉";
  if (days === 1) return "내일이에요! 두근두근 ✨";
  if (days > 1) return `${days}일 남았어요`;
  return `${Math.abs(days)}일 지났어요`;
}

function getDdayProgressPercent(days: number): number {
  if (days <= 0) return 100;
  if (days >= 30) return 10;
  return Math.max(12, Math.min(96, Math.round(((30 - days) / 30) * 100)));
}

export function HomeTab({ onOpenProfileEdit }: HomeTabProps) {
  const {
    currentMemberId,
    members,
    getMember,
    pokes,
    sendPoke,
    specialDdays,
    addSpecialDday,
    deleteSpecialDday,
    showToast,
  } = useFamily();

  const [pokeTarget, setPokeTarget] = useState<FamilyMember | null>(null);
  const [customPokeEmoji, setCustomPokeEmoji] = useState("🥰");
  const [customPokeText, setCustomPokeText] = useState("");
  const [ddayModalOpen, setDdayModalOpen] = useState(false);
  const [newDdayTitle, setNewDdayTitle] = useState("");
  const [newDdayDate, setNewDdayDate] = useState("");
  const [newDdayEmoji, setNewDdayEmoji] = useState("🎉");
  const [newDdayOwner, setNewDdayOwner] = useState<MemberId | "all">(currentMemberId || "all");
  const [burstDdayId, setBurstDdayId] = useState<string | null>(null);
  const [showAllDdays, setShowAllDdays] = useState(false);
  const [confirmDeleteDday, setConfirmDeleteDday] = useState<SpecialDday | null>(null);
  const [lastSeenPokeAt, setLastSeenPokeAt] = useState<string>("");

  useEffect(() => {
    if (!currentMemberId || typeof window === "undefined") return;
    const saved = localStorage.getItem(`happy_home_seen_poke_${currentMemberId}`) || "";
    setLastSeenPokeAt(saved);
  }, [currentMemberId]);

  const markPokesSeen = () => {
    if (!currentMemberId || typeof window === "undefined") return;
    const latestIncomingMs = myReceivedPokes.reduce((max, p) => {
      const t = Date.parse(p.createdAt);
      return Number.isNaN(t) ? max : Math.max(max, t);
    }, 0);
    const seenIso = new Date(Math.max(Date.now(), latestIncomingMs + 1)).toISOString();
    localStorage.setItem(`happy_home_seen_poke_${currentMemberId}`, seenIso);
    setLastSeenPokeAt(seenIso);
  };

  const myReceivedPokes = currentMemberId
    ? pokes.filter((p) => p.toId === currentMemberId)
    : [];
  const lastSeenMs = lastSeenPokeAt ? Date.parse(lastSeenPokeAt) : 0;
  const unreadMyPokes = myReceivedPokes.filter((p) => {
    if (!lastSeenPokeAt || Number.isNaN(lastSeenMs)) return true;
    const t = Date.parse(p.createdAt);
    return Number.isNaN(t) ? p.createdAt > lastSeenPokeAt : t > lastSeenMs;
  });
  const pokeActions = pokeTarget ? getPokeActions(currentMemberId, pokeTarget.id) : [];

  // 지난 D-Day는 제외하고 오늘·다가오는 D-Day만 가까운 순으로 정렬
  const sortedDdays = [...specialDdays]
    .map((sd) => ({ sd, info: calculateDday(sd.targetDate) }))
    .filter(({ info }) => !info.isPast)
    .sort((a, b) => a.info.days - b.info.days);

  const visibleDdays = showAllDdays ? sortedDdays : sortedDdays.slice(0, 3);
  const hiddenDdayCount = Math.max(0, sortedDdays.length - 3);
  const todayYmd = toYmd(getKstNow());

  const openDdayModal = () => {
    setNewDdayOwner(currentMemberId || "all");
    setDdayModalOpen(true);
  };

  const [submittingDday, setSubmittingDday] = useState(false);

  const handleAddSpecialDday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingDday || !newDdayTitle.trim() || !newDdayDate) return;
    if (newDdayDate < todayYmd) {
      showToast("오늘 또는 다가오는 날짜를 선택해 주세요! 📅");
      return;
    }
    setSubmittingDday(true);
    try {
      await addSpecialDday(newDdayTitle, newDdayDate, newDdayEmoji, newDdayOwner);
      setNewDdayTitle("");
      setNewDdayDate("");
      setNewDdayEmoji("🎉");
      setDdayModalOpen(false);
    } finally {
      setSubmittingDday(false);
    }
  };

  const triggerDdayBurst = (id: string) => {
    setBurstDdayId(null);
    requestAnimationFrame(() => {
      setBurstDdayId(id);
      setTimeout(() => {
        setBurstDdayId((prev) => (prev === id ? null : prev));
      }, 900);
    });
  };

  const draftDatePreview = newDdayDate ? calculateDday(newDdayDate) : null;

  return (
    <div className="space-y-5">
      {/* 1. 오늘의 말씀 (첫 화면 최상단!) */}
      <DailyVerseCard />

      {/* 2. 우리 가족 공유 D-Day 보드 */}
      <section id="section-dday" className="doodle-card p-4 space-y-3 scroll-mt-28">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="w-4 h-4 text-[#D97B66] shrink-0" />
            <h2 className="font-bold text-sm text-[#4A3B2C] truncate">우리 가족 D-Day</h2>
            {sortedDdays.length > 0 && (
              <span className="no-scale text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#FADCD5] text-[#8A3F32] shrink-0">
                {sortedDdays.length}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={openDdayModal}
            className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#4A3B2C] text-[#FFFDF9] inline-flex items-center gap-1 shrink-0 whitespace-nowrap shadow-xs active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            D-Day 추가
          </button>
        </div>

        {sortedDdays.length === 0 ? (
          <button
            type="button"
            onClick={openDdayModal}
            className="w-full doodle-card-dashed p-5 text-center space-y-1.5 hover:bg-[#FAF6EE] transition-colors active:scale-[0.99]"
          >
            <div className="text-2xl animate-float-slow">🗓️✨</div>
            <p className="text-xs font-bold text-[#4A3B2C]">
              가족과 함께 기다리는 날을 등록해 보세요!
            </p>
            <p className="no-scale text-[11px] text-[#8F7C68]">
              시험 끝나는 날, 가족 여행, 생일, 기념일 등을 공유할 수 있어요
            </p>
          </button>
        ) : (
          <div className="space-y-2.5">
            {visibleDdays.map(({ sd, info }, idx) => {
              const ownerMember =
                sd.ownerId && sd.ownerId !== "all" ? getMember(sd.ownerId) : null;
              const theme = DDAY_CARD_THEMES[idx % DDAY_CARD_THEMES.length];
              const isHero = idx === 0 && !info.isPast;
              const isBursting = burstDdayId === sd.id;
              const progressPct = getDdayProgressPercent(info.days);
              const countdownCopy = getDdayCountdownCopy(info.days);

              return (
                <div
                  key={sd.id}
                  onClick={() => triggerDdayBurst(sd.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") triggerDdayBurst(sd.id);
                  }}
                  className={`relative rounded-2xl border p-3.5 transition-all cursor-pointer active:scale-[0.99] overflow-hidden ${
                    info.isPast
                      ? "bg-[#F8F4EE] border-[#E4DACB] opacity-75"
                      : theme.card
                  } ${isHero ? "shadow-sm" : ""}`}
                >
                  {/* 탭 시 터지는 귀여운 축하 이모지 버스트 */}
                  {isBursting && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
                      <span className="animate-dday-burst text-2xl mr-4">{sd.emoji}</span>
                      <span
                        className="animate-dday-burst text-xl"
                        style={{ animationDelay: "0.08s" }}
                      >
                        ✨
                      </span>
                      <span
                        className="animate-dday-burst text-2xl ml-4"
                        style={{ animationDelay: "0.14s" }}
                      >
                        🎉
                      </span>
                    </div>
                  )}

                  <div className="flex items-start justify-between gap-2.5">
                    {/* 좌측: 설정한 가족 프로필 사진 + 코너 이모지 스티커 */}
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="relative shrink-0 mt-0.5">
                        {ownerMember ? (
                          <AnimalAvatar
                            animalType={ownerMember.animalType}
                            avatarUrl={ownerMember.avatarUrl}
                            size={isHero ? 48 : 42}
                            className="ring-2 ring-white/90"
                          />
                        ) : (
                          <div
                            className={`${
                              isHero ? "w-12 h-12 text-2xl" : "w-[42px] h-[42px] text-xl"
                            } rounded-full bg-[#FFFDF9] border-2 border-[#D8C5AE] flex items-center justify-center shadow-xs`}
                          >
                            🏡
                          </div>
                        )}
                        <span
                          className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border border-[#E5D9C8] shadow-xs flex items-center justify-center text-xs ${
                            info.isToday ? "animate-bounce" : ""
                          }`}
                        >
                          {sd.emoji}
                        </span>
                      </div>

                      {/* 중앙: 제목(전체 표시) + 입력한 날짜 + 남은 일수 문구 */}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start gap-1 min-w-0">
                          <h3 className="font-bold text-sm text-[#4A3B2C] leading-snug break-keep break-words">
                            {sd.title}
                          </h3>
                          {isHero && !info.isPast && (
                            <Sparkles className="w-3.5 h-3.5 text-[#D99B3E] shrink-0 mt-0.5" />
                          )}
                        </div>
                        <div className="mt-1 flex items-center gap-x-1.5 gap-y-0.5 flex-wrap">
                          <span className="no-scale text-[11px] font-medium text-[#7C6A58] whitespace-nowrap">
                            {info.prettyDate}
                          </span>
                          <span className="no-scale text-[10px] text-[#C4B4A2]">·</span>
                          <span
                            className={`no-scale text-[11px] font-bold whitespace-nowrap ${
                              info.isPast ? "text-[#9A8875]" : theme.accent
                            }`}
                          >
                            {countdownCopy}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* 우측: 큰 손글씨 D-Day 배지 + 삭제 버튼 */}
                    <div className="flex items-center gap-1 shrink-0 pt-0.5">
                      <div
                        className={`px-2.5 py-1.5 rounded-2xl text-center min-w-[60px] shadow-xs ${
                          info.isPast ? "bg-[#D5C9B8] text-[#5C4B3B]" : theme.badge
                        } ${info.isToday || (isHero && info.days <= 3) ? "animate-dday-pulse" : ""}`}
                      >
                        <span className="font-hand text-[22px] font-bold leading-none whitespace-nowrap block">
                          {info.badge}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeleteDday(sd);
                        }}
                        className="p-1.5 rounded-full text-[#B4A391] hover:text-[#C96B57] hover:bg-white/70 transition-colors"
                        aria-label="D-Day 삭제"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* 가장 가까운 D-Day(히어로 카드)에 설레는 카운트다운 진행 바 표시 */}
                  {isHero && !info.isPast && (
                    <div className="mt-3 pt-2 border-t border-dashed border-[#E6D8C6]/80 space-y-1">
                      <div className={`w-full h-2 rounded-full overflow-hidden ${theme.track}`}>
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${theme.bar}`}
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between no-scale text-[10px] text-[#8F7C68]">
                        <span>{info.isToday ? "오늘 드디어 그날! 🎊" : "설레는 카운트다운 중"}</span>
                        <span className="font-hand text-xs">{sd.targetDate.replace(/-/g, ".")}</span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {hiddenDdayCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAllDdays((prev) => !prev)}
                className="w-full py-2 rounded-xl bg-[#FAF6F0] border border-dashed border-[#DFD2BF] text-xs font-bold text-[#7C6A58] hover:bg-[#F5EDE1] inline-flex items-center justify-center gap-1 transition-colors active:scale-[0.99]"
              >
                {showAllDdays ? (
                  <>
                    <ChevronUp className="w-3.5 h-3.5" />
                    접기
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3.5 h-3.5" />
                    D-Day {hiddenDdayCount}개 더보기
                  </>
                )}
              </button>
            )}
          </div>
        )}
      </section>

      {/* 3. 오늘의 1분 암기카드 (AI 매일 1장 자동 출제) */}
      <DailyFlashcard />

      {/* 4. 우리 가족 4인방 지금 (상태 말풍선 & 따뜻한 찌르기) */}
      <section id="section-pokes" className="space-y-2.5 scroll-mt-28">
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5">
            <HeartHandshake className="w-4 h-4 text-[#D97B66]" />
            <h2 className="font-bold text-sm text-[#4A3B2C]">우리 가족 지금 뭐해?</h2>
          </div>
          <span className="font-hand text-sm text-[#8F7C68]">톡 눌러서 마음 보내기</span>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {members.map((m) => {
            const isMe = m.id === currentMemberId;
            const receivedForMember = pokes.filter((p) => p.toId === m.id).slice(0, 2);
            const hasUnreadForMe = isMe && unreadMyPokes.length > 0;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => (isMe ? onOpenProfileEdit() : setPokeTarget(m))}
                className={`relative doodle-card p-3.5 text-left flex flex-col justify-between transition-transform active:scale-[0.98] ${
                  isMe ? "ring-2 ring-[#E8B4A2] bg-[#FFFBF5]" : ""
                }`}
              >
                {/* 최근 받은 마음 이모지 떠있는 미니 뱃지 */}
                {receivedForMember.length > 0 && (
                  <span
                    className={`absolute -top-2 -right-1.5 inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-[11px] font-bold shadow-sm border animate-float-slow ${
                      hasUnreadForMe
                        ? "bg-[#D96B59] text-white border-[#C45746]"
                        : "bg-[#FFFDF9] text-[#7A3F32] border-[#F0CFC7]"
                    }`}
                  >
                    <span>{receivedForMember[0].emoji}</span>
                    {hasUnreadForMe && <span className="text-[9px]">NEW</span>}
                  </span>
                )}

                <div className="flex items-center gap-2.5">
                  <AnimalAvatar animalType={m.animalType} avatarUrl={m.avatarUrl} size={46} />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      <span className="font-bold text-sm text-[#4A3B2C] truncate">{m.name}</span>
                      {isMe && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#FADCD5] text-[#8A3F32] font-bold">
                          나
                        </span>
                      )}
                    </div>
                    <p className="no-scale text-[11px] text-[#9A8875]">{m.roleLabel}</p>
                  </div>
                </div>

                {/* 말풍선 */}
                <div className="mt-3 relative bg-[#FAF6EE] border border-[#EAE0D0] rounded-2xl px-3 py-2">
                  <p className="text-xs text-[#4A3B2C] leading-snug line-clamp-2">
                    <span className="mr-1">{m.statusEmoji}</span>
                    {m.statusText || "오늘도 화이팅!"}
                  </p>
                </div>

                {/* 이 가족이 최근 받은 마음 미리보기 칩 */}
                {receivedForMember.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {receivedForMember.map((pk) => {
                      const sender = getMember(pk.fromId);
                      return (
                        <span
                          key={pk.id}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#FDF1EE] border border-[#F2D5CD] text-[10px] font-medium text-[#7A3F32] max-w-full truncate"
                        >
                          <span>{pk.emoji}</span>
                          <span className="truncate">{sender.name}</span>
                        </span>
                      );
                    })}
                  </div>
                )}

                <div className="mt-2 flex items-center justify-between text-[10px] text-[#A69583]">
                  <span>{formatRelativeTime(m.updatedAt)}</span>
                  <span className="font-medium text-[#C07A5B]">
                    {isMe ? "내 상태 수정 ✏️" : "마음 보내기 💌"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* 우리 가족 마음상태 하단: 가족들로부터 받은 마음 (둥실둥실 버블) */}
        {pokes.length > 0 && (
          <div className="doodle-card-dashed p-4 space-y-3 bg-[#FFFDF9]/90">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <Heart className="w-3.5 h-3.5 text-[#D96B59] fill-[#F4B8AC] shrink-0" />
                <h3 className="text-xs font-bold text-[#4A3B2C] truncate">
                  {myReceivedPokes.length > 0
                    ? "나에게 날아온 따뜻한 마음"
                    : "우리 가족 사이에 오간 마음"}
                </h3>
                {unreadMyPokes.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[#D96B59] text-white text-[10px] font-bold animate-pulse shrink-0">
                    +{unreadMyPokes.length} NEW
                  </span>
                )}
              </div>
              {unreadMyPokes.length > 0 ? (
                <button
                  type="button"
                  onClick={markPokesSeen}
                  className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#FDF1EE] border border-[#F0CFC7] text-[#B85746] shrink-0 active:scale-95"
                >
                  <Check className="w-3 h-3" />
                  잘 받았어요
                </button>
              ) : (
                <span className="font-hand text-xs text-[#9A8875] shrink-0">
                  톡 눌러 답장하기
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 pt-0.5">
              {(myReceivedPokes.length > 0 ? myReceivedPokes : pokes).slice(0, 6).map((pk, idx) => {
                const from = getMember(pk.fromId);
                const to = getMember(pk.toId);
                const isUnread =
                  pk.toId === currentMemberId && (!lastSeenPokeAt || pk.createdAt > lastSeenPokeAt);
                const style = BUBBLE_STYLES[idx % BUBBLE_STYLES.length];
                const canReply = from.id !== currentMemberId;

                return (
                  <button
                    key={pk.id}
                    type="button"
                    onClick={() => {
                      if (isUnread) markPokesSeen();
                      if (canReply) setPokeTarget(from);
                    }}
                    style={{ animationDelay: `${(idx % 4) * 0.45}s` }}
                    className={`animate-float-bubble relative inline-flex items-center gap-2 pl-2 pr-3 py-1.5 rounded-2xl border shadow-xs text-left transition-transform active:scale-95 ${style} ${
                      isUnread ? "ring-2 ring-[#E89B8B]" : ""
                    }`}
                  >
                    <AnimalAvatar
                      animalType={from.animalType}
                      avatarUrl={from.avatarUrl}
                      size={26}
                      className="shrink-0"
                    />
                    <div className="leading-tight">
                      <div className="flex items-center gap-1">
                        <span className="text-[11px] font-bold">
                          {myReceivedPokes.length > 0 ? from.name : `${from.name}→${to.name}`}
                        </span>
                        <span className="text-[10px] opacity-65">
                          {formatRelativeTime(pk.createdAt)}
                        </span>
                      </div>
                      <p className="no-scale text-xs font-medium">{pk.label}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* 따뜻한 찌르기 선택 모달 */}
      {pokeTarget && (
        <BottomSheet
          onClose={() => {
            setPokeTarget(null);
            setCustomPokeText("");
          }}
          backdropClassName="bg-[#3B2E22]/45 backdrop-blur-[2px]"
          sheetClassName="max-h-[84vh]"
          header={(requestClose) => (
            <div className="flex items-center justify-between px-5 pt-2 pb-2">
              <div className="flex items-center gap-2.5">
                <AnimalAvatar
                  animalType={pokeTarget.animalType}
                  avatarUrl={pokeTarget.avatarUrl}
                  size={42}
                />
                <div>
                  <h3 className="font-bold text-sm text-[#4A3B2C]">
                    {pokeTarget.name}에게 마음 보내기
                  </h3>
                  <p className="text-xs text-[#8F7C68]">골라 보내거나 직접 적어서 보낼 수 있어요</p>
                </div>
              </div>
              <button
                type="button"
                onClick={requestClose}
                className="p-1.5 rounded-full hover:bg-[#EFE5D5] text-[#7C6A58]"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        >
          <div className="overflow-y-auto px-5 pt-2 pb-4 grid grid-cols-1 gap-2">
            {pokeActions.map((act) => (
              <button
                key={act.label}
                type="button"
                onClick={async () => {
                  const targetId: MemberId = pokeTarget.id;
                  setPokeTarget(null);
                  setCustomPokeText("");
                  await sendPoke(targetId, act.emoji, act.label);
                }}
                className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#FAF6F0] border border-[#E6D9C7] hover:bg-[#FDF0EB] hover:border-[#E5B2A3] transition-all active:scale-[0.98]"
              >
                <span className="text-2xl">{act.emoji}</span>
                <span className="font-bold text-sm text-[#4A3B2C]">{act.label}</span>
              </button>
            ))}
          </div>

          {/* 직접 이모티콘 + 텍스트 작성해서 마음 보내기 */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const trimmed = customPokeText.trim();
              if (!trimmed || !pokeTarget) return;
              const targetId: MemberId = pokeTarget.id;
              const emoji = customPokeEmoji || "🥰";
              setPokeTarget(null);
              setCustomPokeText("");
              await sendPoke(targetId, emoji, trimmed);
            }}
            className="px-4 pt-3 modal-bottom-safe border-t border-dashed border-[#E6D9C5] bg-[#FAF6F0] space-y-2"
          >
            <p className="text-[11px] font-bold text-[#7C6A58] px-0.5">
              ✏️ 직접 적어서 보내기
            </p>
            <div className="flex items-center gap-2 w-full min-w-0">
              <EmojiPickerButton
                value={customPokeEmoji}
                onChange={setCustomPokeEmoji}
                options={POKE_EMOJIS}
                label="마음 이모티콘 고르기"
              />
              <input
                type="text"
                value={customPokeText}
                onChange={(e) => setCustomPokeText(e.target.value)}
                maxLength={32}
                placeholder="전하고 싶은 한 마디를 적어보세요"
                className="flex-1 min-w-0 w-full h-[42px] px-3.5 rounded-xl bg-[#FFFDF9] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#C98A54]"
              />
              <button
                type="submit"
                disabled={!customPokeText.trim()}
                aria-label="마음 보내기"
                className="h-[42px] px-3.5 rounded-xl bg-[#4A3B2C] text-[#FFFDF9] shrink-0 inline-flex items-center justify-center active:scale-95 disabled:opacity-40"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </form>
        </BottomSheet>
      )}

      {/* 우리 가족 D-Day 추가 모달 */}
      {ddayModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setDdayModalOpen(false)}
        >
          <form
            onSubmit={handleAddSpecialDday}
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-sm bg-[#FFFDF9] rounded-[24px] border-2 border-[#E5D9C8] p-5 space-y-4 overflow-hidden shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-sm text-[#4A3B2C]">우리 가족 D-Day 추가</h3>
                <p className="no-scale text-[11px] text-[#8F7C68]">가족 모두가 함께 기다리는 날을 적어보세요</p>
              </div>
              <button
                type="button"
                onClick={() => setDdayModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#FAF6F0] text-[#7C6A58]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1. 누구의 D-Day (프로필 사진 표시 대상) */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#7C6A58]">
                👤 표시할 가족 사진
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {members.map((m) => {
                  const selected = newDdayOwner === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setNewDdayOwner(m.id)}
                      className={`flex flex-col items-center py-1.5 px-1 rounded-xl border transition-all ${
                        selected
                          ? "bg-[#FDF1EE] border-[#D97B66] ring-1 ring-[#D97B66]"
                          : "bg-[#FAF6F0] border-[#E6D9C7]"
                      }`}
                    >
                      <AnimalAvatar
                        animalType={m.animalType}
                        avatarUrl={m.avatarUrl}
                        size={30}
                      />
                      <span className="no-scale text-[10px] font-bold text-[#4A3B2C] mt-1 truncate max-w-full">
                        {m.name}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setNewDdayOwner("all")}
                  className={`flex flex-col items-center py-1.5 px-1 rounded-xl border transition-all ${
                    newDdayOwner === "all"
                      ? "bg-[#FDF1EE] border-[#D97B66] ring-1 ring-[#D97B66]"
                      : "bg-[#FAF6F0] border-[#E6D9C7]"
                  }`}
                >
                  <div className="w-[30px] h-[30px] rounded-full bg-white border border-[#D8C5AE] flex items-center justify-center text-sm">
                    🏡
                  </div>
                  <span className="no-scale text-[10px] font-bold text-[#4A3B2C] mt-1">
                    모두
                  </span>
                </button>
              </div>
            </div>

            {/* 2. 이모티콘 + 제목 */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-[#7C6A58]">
                ✏️ D-Day 이름
              </label>
              <div className="flex items-center gap-2 w-full min-w-0">
                <EmojiPickerButton
                  value={newDdayEmoji}
                  onChange={setNewDdayEmoji}
                  options={DDAY_EMOJIS}
                  label="D-Day 이모티콘 고르기"
                />
                <input
                  type="text"
                  value={newDdayTitle}
                  onChange={(e) => setNewDdayTitle(e.target.value)}
                  placeholder="예: 기말고사 끝!, 가족 여행, 생일"
                  required
                  className="flex-1 min-w-0 w-full h-[42px] px-3 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#C98A54]"
                />
              </div>
            </div>

            {/* 3. 날짜 선택 (iOS에서도 빈칸처럼 보이지 않도록 명확한 안내 + 즉시 D-Day 미리보기) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block text-[11px] font-bold text-[#7C6A58]">
                  📅 날짜 선택
                </label>
                {draftDatePreview && (
                  <span className="no-scale text-[11px] font-bold text-[#C96B57]">
                    {draftDatePreview.badge} · {getDdayCountdownCopy(draftDatePreview.days)}
                  </span>
                )}
              </div>
              <div className="relative w-full min-w-0 overflow-hidden rounded-xl border border-[#E2D4C0] bg-[#FAF6F0] focus-within:border-[#C98A54]">
                {!newDdayDate && (
                  <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center gap-1.5 text-sm text-[#9A8875]">
                    <Calendar className="w-4 h-4 text-[#C98A54]" />
                    날짜를 선택해 주세요
                  </span>
                )}
                <input
                  type="date"
                  min={todayYmd}
                  value={newDdayDate}
                  onChange={(e) => setNewDdayDate(e.target.value)}
                  required
                  aria-label="날짜 선택"
                  className={`block w-full min-w-0 max-w-full h-[44px] appearance-none bg-transparent px-3.5 py-2.5 text-sm focus:outline-none ${
                    newDdayDate ? "text-[#4A3B2C] font-medium" : "text-transparent"
                  }`}
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!newDdayTitle.trim() || !newDdayDate}
              className="w-full py-3 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] text-sm font-bold active:scale-[0.98] disabled:opacity-45"
            >
              우리 가족 D-Day 등록하기
            </button>
          </form>
        </div>
      )}
      {/* D-Day 삭제 확인 모달 */}
      {confirmDeleteDday && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setConfirmDeleteDday(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-[310px] bg-[#FFFDF9] rounded-[24px] border-2 border-[#E5D9C8] p-5 space-y-4 shadow-2xl text-center"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#FDF1EE] border border-[#F2CFC6] flex items-center justify-center text-2xl">
              {confirmDeleteDday.emoji}
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-sm text-[#4A3B2C]">
                이 D-Day를 삭제할까요?
              </h3>
              <p className="text-xs font-bold text-[#B85746]">
                &ldquo;{confirmDeleteDday.title}&rdquo;
              </p>
              <p className="no-scale text-[11px] text-[#8F7C68]">
                {calculateDday(confirmDeleteDday.targetDate).prettyDate} · 삭제하면 가족 모두의 화면에서 사라져요
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteDday(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#DFD2BF] text-xs font-bold text-[#7C6A58] active:scale-95"
              >
                취소
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDeleteDday.id;
                  setConfirmDeleteDday(null);
                  await deleteSpecialDday(id);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#D96B59] text-white text-xs font-bold active:scale-95"
              >
                삭제할게요
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
