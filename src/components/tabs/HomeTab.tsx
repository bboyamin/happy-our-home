"use client";

import React, { useState } from "react";
import { Calendar, Edit3, HeartHandshake, Plus, Sparkles, Trash2, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { DailyVerseCard } from "@/components/DailyVerseCard";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import { calculateDday, formatRelativeTime } from "@/lib/dateUtils";
import { FamilyMember, MemberId } from "@/types/family";

interface HomeTabProps {
  onOpenProfileEdit: () => void;
}

const POKE_ACTIONS = [
  { emoji: "🫂", label: "꼭 안아주기" },
  { emoji: "🍫", label: "당 충전 보내기" },
  { emoji: "🍀", label: "오늘도 힘내!" },
  { emoji: "❤️", label: "많이 사랑해" },
  { emoji: "🚗", label: "주말 픽업 대기중" },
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
  const [editingReturnFor, setEditingReturnFor] = useState<FamilyMember | null>(null);
  const [draftDate, setDraftDate] = useState("");
  const [ddayModalOpen, setDdayModalOpen] = useState(false);
  const [newDdayTitle, setNewDdayTitle] = useState("");
  const [newDdayDate, setNewDdayDate] = useState("");
  const [newDdayEmoji, setNewDdayEmoji] = useState("🎉");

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

              <p className="text-[11px] text-[#7C6A58] mt-1.5 truncate">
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
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => (isMe ? onOpenProfileEdit() : setPokeTarget(m))}
                className={`doodle-card p-3.5 text-left flex flex-col justify-between transition-transform active:scale-[0.98] ${
                  isMe ? "ring-2 ring-[#E8B4A2] bg-[#FFFBF5]" : ""
                }`}
              >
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
                    <p className="text-[11px] text-[#9A8875]">{m.roleLabel}</p>
                  </div>
                </div>

                {/* 말풍선 */}
                <div className="mt-3 relative bg-[#FAF6EE] border border-[#EAE0D0] rounded-2xl px-3 py-2">
                  <p className="text-xs text-[#4A3B2C] leading-snug line-clamp-2">
                    <span className="mr-1">{m.statusEmoji}</span>
                    {m.statusText || "오늘도 화이팅!"}
                  </p>
                </div>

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
      </section>

      {/* 4. 최근 주고받은 따뜻한 마음 */}
      {pokes.length > 0 && (
        <section className="doodle-card-dashed p-4 space-y-2">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#C98A54]" />
            <h3 className="text-xs font-bold text-[#7C6A58]">방금 오간 따뜻한 마음</h3>
          </div>
          <div className="space-y-1.5">
            {pokes.slice(0, 4).map((pk) => {
              const from = getMember(pk.fromId);
              const to = getMember(pk.toId);
              return (
                <div
                  key={pk.id}
                  className="flex items-center justify-between text-xs bg-[#FAF6F0] px-3 py-2 rounded-xl"
                >
                  <span className="text-[#4A3B2C]">
                    <strong>{from.name}</strong> → <strong>{to.name}</strong> : {pk.emoji}{" "}
                    {pk.label}
                  </span>
                  <span className="text-[10px] text-[#A69583] shrink-0 ml-2">
                    {formatRelativeTime(pk.createdAt)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 따뜻한 찌르기 선택 모달 */}
      {pokeTarget && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/45 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
          onClick={() => setPokeTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-md bg-[#FFFDF9] rounded-t-[28px] sm:rounded-[26px] border-t-2 sm:border-2 border-[#E5D9C8] p-5 modal-bottom-safe space-y-4"
          >
            <div className="flex items-center justify-between">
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
                  <p className="text-xs text-[#8F7C68]">한 번 톡 누르면 바로 전해져요</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPokeTarget(null)}
                className="p-1.5 rounded-full hover:bg-[#EFE5D5] text-[#7C6A58]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {POKE_ACTIONS.map((act) => (
                <button
                  key={act.label}
                  type="button"
                  onClick={async () => {
                    const targetId: MemberId = pokeTarget.id;
                    setPokeTarget(null);
                    await sendPoke(targetId, act.emoji, act.label);
                  }}
                  className="flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#FAF6F0] border border-[#E6D9C7] hover:bg-[#FDF0EB] hover:border-[#E5B2A3] transition-all active:scale-[0.98]"
                >
                  <span className="text-2xl">{act.emoji}</span>
                  <span className="font-bold text-sm text-[#4A3B2C]">{act.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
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
            <input
              type="date"
              value={draftDate}
              onChange={(e) => setDraftDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C]"
            />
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
            className="animate-pop-in w-full max-w-sm bg-[#FFFDF9] rounded-[24px] border-2 border-[#E5D9C8] p-5 space-y-3.5"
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
              <input
                type="text"
                value={newDdayEmoji}
                onChange={(e) => setNewDdayEmoji(e.target.value)}
                maxLength={4}
                className="w-12 shrink-0 text-center py-2 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0]"
              />
              <input
                type="text"
                value={newDdayTitle}
                onChange={(e) => setNewDdayTitle(e.target.value)}
                placeholder="예: 기말고사 끝!, 가족 여행, 엄마 생신"
                required
                className="flex-1 min-w-0 w-full px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
              />
            </div>
            <input
              type="date"
              value={newDdayDate}
              onChange={(e) => setNewDdayDate(e.target.value)}
              required
              className="w-full px-3 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
            />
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
