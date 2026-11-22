"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Check, Edit3, Heart, HeartHandshake, Plus, Send, Trash2, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { DailyVerseCard } from "@/components/DailyVerseCard";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import EmojiPickerButton from "@/components/EmojiPickerButton";
import { calculateDday, formatRelativeTime } from "@/lib/dateUtils";
import { FamilyMember, MemberId } from "@/types/family";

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

export function HomeTab({ onOpenProfileEdit }: HomeTabProps) {
  const {
    currentMemberId,
    members,
    getMember,
    updateMemberProfile,
    pokes,
    sendPoke,
    specialDdays,
    addSpecialDday,
    deleteSpecialDday,
  } = useFamily();

  const [pokeTarget, setPokeTarget] = useState<FamilyMember | null>(null);
  const [customPokeEmoji, setCustomPokeEmoji] = useState("🥰");
  const [customPokeText, setCustomPokeText] = useState("");
  const [editingReturnFor, setEditingReturnFor] = useState<FamilyMember | null>(null);
  const [draftDate, setDraftDate] = useState("");
  const [ddayModalOpen, setDdayModalOpen] = useState(false);
  const [newDdayTitle, setNewDdayTitle] = useState("");
  const [newDdayDate, setNewDdayDate] = useState("");
  const [newDdayEmoji, setNewDdayEmoji] = useState("🎉");
  const [lastSeenPokeAt, setLastSeenPokeAt] = useState<string>("");

  useEffect(() => {
    if (!currentMemberId || typeof window === "undefined") return;
    const saved = localStorage.getItem(`happy_home_seen_poke_${currentMemberId}`) || "";
    setLastSeenPokeAt(saved);
  }, [currentMemberId]);

  const markPokesSeen = () => {
    if (!currentMemberId || typeof window === "undefined") return;
    const now = new Date().toISOString();
    localStorage.setItem(`happy_home_seen_poke_${currentMemberId}`, now);
    setLastSeenPokeAt(now);
  };

  const myReceivedPokes = currentMemberId
    ? pokes.filter((p) => p.toId === currentMemberId)
    : [];
  const unreadMyPokes = myReceivedPokes.filter(
    (p) => !lastSeenPokeAt || p.createdAt > lastSeenPokeAt
  );
  const pokeActions = pokeTarget ? getPokeActions(currentMemberId, pokeTarget.id) : [];

  const son = getMember("son");
  const daughter = getMember("daughter");
  const sonDday = calculateDday(son.returnDate);
  const daughterDday = calculateDday(daughter.returnDate);

  const openReturnEditor = (child: FamilyMember) => {
    const info = calculateDday(child.returnDate);
    setDraftDate(info.targetYmd);
    setEditingReturnFor(child);
  };

  const handleSaveReturnDate = async (resetToAuto = false) => {
    if (!editingReturnFor) return;
    await updateMemberProfile(editingReturnFor.id, {
      returnDate: resetToAuto ? null : draftDate,
    });
    setEditingReturnFor(null);
  };

  const handleAddSpecialDday = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDdayTitle.trim() || !newDdayDate) return;
    await addSpecialDday(newDdayTitle, newDdayDate, newDdayEmoji);
    setNewDdayTitle("");
    setNewDdayDate("");
    setNewDdayEmoji("🎉");
    setDdayModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* 1. 오늘의 말씀 (첫 화면 최상단!) */}
      <DailyVerseCard />

      {/* 2. 아들·딸 각각의 주말 상봉 D-Day */}
      <section className="doodle-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Calendar className="w-4 h-4 text-[#D97B66] shrink-0" />
            <h2 className="font-bold text-sm text-[#4A3B2C] truncate">우리 아이들 집에 오는 날</h2>
          </div>
          <button
            type="button"
            onClick={() => setDdayModalOpen(true)}
            className="text-xs px-2.5 py-1 rounded-full bg-[#FAF6F0] border border-[#E5D9C8] text-[#7C6A58] inline-flex items-center gap-1 shrink-0 whitespace-nowrap active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            특별 D-Day
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {[
            { child: son, dday: sonDday, bg: "bg-[#FBF5E6] border-[#EAD9B0]", pill: "bg-[#E6A94C]" },
            { child: daughter, dday: daughterDday, bg: "bg-[#FDF1EE] border-[#F0CFC7]", pill: "bg-[#DF8271]" },
          ].map(({ child, dday, bg, pill }) => (
            <div
              key={child.id}
              className={`relative rounded-2xl border p-3 flex flex-col justify-between min-w-0 ${bg}`}
            >
              <div className="flex items-center justify-between gap-1 mb-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <AnimalAvatar animalType={child.animalType} avatarUrl={child.avatarUrl} size={26} />
                  <span className="font-bold text-xs text-[#4A3B2C] truncate">{child.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openReturnEditor(child)}
                  className="p-1 rounded-full hover:bg-white/60 text-[#8F7C68] shrink-0"
                  title="귀가 날짜 수정"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="font-hand text-[26px] font-bold text-[#4A3B2C] leading-none whitespace-nowrap">
                  {dday.badge}
                </span>
                <span className={`text-[10px] font-bold text-white px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${pill}`}>
                  {child.returnDate ? "직접 설정" : "매주 금"}
                </span>
              </div>

              <p className="no-scale text-[11px] text-[#7C6A58] mt-1.5 truncate">
                {dday.isToday ? "오늘 집에 오는 날! 🎉" : `${dday.prettyDate} 저녁`}
              </p>
            </div>
          ))}
        </div>

        {/* 추가 특별 D-Day 칩 */}
        {specialDdays.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {specialDdays.map((sd) => {
              const info = calculateDday(sd.targetDate);
              return (
                <div
                  key={sd.id}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF6F0] border border-[#E5D9C8] text-xs text-[#4A3B2C]"
                >
                  <span>{sd.emoji}</span>
                  <span className="font-medium">{sd.title}</span>
                  <span className="font-hand font-bold text-[#C96B57] text-sm">{info.badge}</span>
                  <button
                    type="button"
                    onClick={() => deleteSpecialDday(sd.id)}
                    className="ml-0.5 text-[#B4A391] hover:text-[#C96B57]"
                    aria-label="삭제"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. 우리 가족 4인방 지금 (상태 말풍선 & 따뜻한 찌르기) */}
      <section className="space-y-2.5">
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

      {/* 자녀별 귀가일 수정 모달 */}
      {editingReturnFor && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setEditingReturnFor(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-sm bg-[#FFFDF9] rounded-[24px] border-2 border-[#E5D9C8] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#4A3B2C]">
                {editingReturnFor.name} 집에 오는 날짜 수정
              </h3>
              <button
                type="button"
                onClick={() => setEditingReturnFor(null)}
                className="p-1 rounded-full text-[#7C6A58]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#7C6A58]">
              기본값은 매주 금요일 저녁이에요. 이번 주에 다른 날 오면 날짜를 직접 지정해 주세요!
            </p>
            <div className="w-full min-w-0 overflow-hidden rounded-xl border border-[#E2D4C0] bg-[#FAF6F0]">
              <input
                type="date"
                value={draftDate}
                onChange={(e) => setDraftDate(e.target.value)}
                className="block w-full min-w-0 max-w-full appearance-none bg-transparent px-3.5 py-2.5 text-sm text-[#4A3B2C] focus:outline-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => handleSaveReturnDate(true)}
                className="flex-1 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#DCCBB5] text-xs font-bold text-[#7C6A58]"
              >
                매주 금요일 자동
              </button>
              <button
                type="button"
                onClick={() => handleSaveReturnDate(false)}
                className="flex-1 py-2.5 rounded-xl bg-[#4A3B2C] text-xs font-bold text-[#FFFDF9]"
              >
                이 날짜로 저장
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 특별 D-Day 추가 모달 */}
      {ddayModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setDdayModalOpen(false)}
        >
          <form
            onSubmit={handleAddSpecialDday}
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-sm bg-[#FFFDF9] rounded-[24px] border-2 border-[#E5D9C8] p-5 space-y-3.5 overflow-hidden"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm text-[#4A3B2C]">우리 가족 특별 D-Day 추가</h3>
              <button
                type="button"
                onClick={() => setDdayModalOpen(false)}
                className="p-1 text-[#7C6A58]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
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
                placeholder="예: 기말고사 끝!, 가족 여행, 엄마 생신"
                required
                className="flex-1 min-w-0 w-full h-[42px] px-3 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#C98A54]"
              />
            </div>
            <div className="w-full min-w-0 overflow-hidden rounded-xl border border-[#E2D4C0] bg-[#FAF6F0]">
              <input
                type="date"
                value={newDdayDate}
                onChange={(e) => setNewDdayDate(e.target.value)}
                required
                className="block w-full min-w-0 max-w-full appearance-none bg-transparent px-3.5 py-2.5 text-sm text-[#4A3B2C] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#4A3B2C] text-[#FFFDF9] text-sm font-bold"
            >
              추가하기
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
