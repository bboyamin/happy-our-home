"use client";

import React, { useState } from "react";
import { Check, CheckSquare, Plus, Square, Ticket, Trash2, UtensilsCrossed, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import EmojiPickerButton from "@/components/EmojiPickerButton";
import { MemberId, WeekendWish } from "@/types/family";

const COUPON_EMOJIS = [
  "🎟️", "🚗", "🧋", "🍗", "💆", "🎬",
  "🍕", "🍰", "🛍️", "🎮", "🍜", "☕",
  "💐", "🎁", "👑", "❤️", "🍓", "✨",
];

const FOOD_CATS: WeekendWish["category"][] = ["집밥", "간식", "외식", "야식"];

const COUPON_PRESETS = [
  { emoji: "🚗", title: "아빠 전용 기숙사 픽업권" },
  { emoji: "🧋", title: "원하는 카페 음료 1잔권" },
  { emoji: "🍗", title: "주말 야식 메뉴 결정권" },
  { emoji: "💆", title: "어깨 안마 10분권" },
  { emoji: "🎬", title: "주말 영화/넷플릭스 선택권" },
];

export function WeekendTab() {
  const {
    currentMemberId,
    members,
    getMember,
    wishes,
    addWish,
    toggleWishAccept,
    deleteWish,
    packing,
    addPackingItem,
    togglePackingItem,
    deletePackingItem,
    coupons,
    addCoupon,
    useCoupon,
  } = useFamily();

  const [foodName, setFoodName] = useState("");
  const [foodCat, setFoodCat] = useState<WeekendWish["category"]>("집밥");
  const [foodNote, setFoodNote] = useState("");
  const [packingInput, setPackingInput] = useState("");
  const [submittingWish, setSubmittingWish] = useState(false);
  const [submittingPacking, setSubmittingPacking] = useState(false);
  const [submittingCoupon, setSubmittingCoupon] = useState(false);

  const [couponModalOpen, setCouponModalOpen] = useState(false);
  const [confirmUseCoupon, setConfirmUseCoupon] = useState<{ id: string; title: string } | null>(null);
  const [cpTo, setCpTo] = useState<MemberId>(currentMemberId === "son" ? "dad" : "son");
  const [cpTitle, setCpTitle] = useState("");
  const [cpEmoji, setCpEmoji] = useState("🎟️");
  const [cpDesc, setCpDesc] = useState("");
  const [visibleCouponCount, setVisibleCouponCount] = useState(6);

  const openCouponModal = () => {
    const others = members.filter((m) => m.id !== currentMemberId);
    if (others.length > 0 && (!cpTo || cpTo === currentMemberId)) {
      setCpTo(others[0].id);
    }
    setCouponModalOpen(true);
  };

  const shownCoupons = coupons.slice(0, visibleCouponCount);
  const remainingCoupons = Math.max(0, coupons.length - shownCoupons.length);

  const handleAddWish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!foodName.trim() || submittingWish) return;
    setSubmittingWish(true);
    try {
      await addWish(foodName, foodCat, foodNote);
      setFoodName("");
      setFoodNote("");
    } finally {
      setSubmittingWish(false);
    }
  };

  const handleAddPacking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!packingInput.trim() || submittingPacking) return;
    setSubmittingPacking(true);
    try {
      await addPackingItem(packingInput);
      setPackingInput("");
    } finally {
      setSubmittingPacking(false);
    }
  };

  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cpTitle.trim() || submittingCoupon) return;
    const validTarget =
      cpTo && cpTo !== currentMemberId
        ? cpTo
        : members.find((m) => m.id !== currentMemberId)?.id;
    if (!validTarget) return;
    setSubmittingCoupon(true);
    try {
      await addCoupon(validTarget, cpTitle, cpEmoji, cpDesc);
      setCpTitle("");
      setCpDesc("");
      setCouponModalOpen(false);
    } finally {
      setSubmittingCoupon(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 1. 이번 주말 먹고 싶은 것 */}
      <section className="doodle-card washi-tape p-4 pt-6 space-y-3.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <UtensilsCrossed className="w-4 h-4 text-[#D97B66]" />
            <h2 className="font-bold text-sm text-[#4A3B2C]">이번 주말 먹고 싶은 것</h2>
          </div>
          <span className="font-hand text-xs text-[#8F7C68]">매주 월요일 자동 초기화 ✨</span>
        </div>

        <form onSubmit={handleAddWish} className="space-y-2 bg-[#FAF6F0] p-3 rounded-2xl border border-[#EAE0D0]">
          <div className="flex gap-1.5 flex-wrap">
            {FOOD_CATS.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFoodCat(cat)}
                className={`px-2.5 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  foodCat === cat
                    ? "bg-[#4A3B2C] text-[#FFFDF9]"
                    : "bg-[#FFFDF9] text-[#7C6A58] border border-[#E5D9C8]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 w-full min-w-0">
            <input
              type="text"
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="먹고 싶은 집밥, 간식, 야식..."
              className="flex-1 min-w-0 w-full px-3 py-2 rounded-xl bg-[#FFFDF9] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#C98A54]"
            />
            <button
              type="submit"
              className="px-3.5 py-2 rounded-xl bg-[#D97B66] text-white text-xs font-bold shrink-0 whitespace-nowrap active:scale-95"
            >
              찜하기
            </button>
          </div>
          <input
            type="text"
            value={foodNote}
            onChange={(e) => setFoodNote(e.target.value)}
            placeholder="한 줄 메모 (선택: 예) 토요일 점심에 먹어요!)"
            className="w-full px-3 py-1.5 rounded-xl bg-[#FFFDF9]/80 border border-[#EAE0D0] text-xs text-[#5C4B3B] focus:outline-none"
          />
        </form>

        <div className="space-y-2.5">
          {wishes.length === 0 && (
            <p className="text-center text-xs text-[#A69583] py-4">
              아직 찜한 메뉴가 없어요. 이번 주말 먹고 싶은 걸 적어볼까요?
            </p>
          )}
          {wishes.map((w) => {
            const who = getMember(w.memberId);
            return (
              <div
                key={w.id}
                className={`relative rounded-2xl border p-3.5 transition-all ${
                  w.accepted
                    ? "bg-[#F3F8F2] border-[#C9DEC6]"
                    : "bg-[#FFFDF9] border-[#E6D9C5]"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <AnimalAvatar animalType={who.animalType} avatarUrl={who.avatarUrl} size={34} />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FBF0C4] text-[#7D5B1C]">
                          {w.category}
                        </span>
                        <span className="font-bold text-sm text-[#4A3B2C]">{w.foodName}</span>
                      </div>
                      {w.note && <p className="text-xs text-[#7C6A58] mt-1">{w.note}</p>}
                      <p className="text-[10px] text-[#A69583] mt-1">{who.name}님의 소원</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleWishAccept(w.id)}
                      className={`text-[11px] font-bold px-2.5 py-1 rounded-full border whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                        w.accepted
                          ? "stamp-badge text-[#487A51] border-[#5B8C64] bg-[#E5F2E3]"
                          : "bg-[#FAF6F0] border-[#DFD2BF] text-[#7C6A58]"
                      }`}
                    >
                      {w.accepted
                        ? `👩‍🍳 ${w.acceptedBy ? getMember(w.acceptedBy).name : ""} 접수완료`
                        : "접수하기"}
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteWish(w.id)}
                      className="p-1 text-[#C4B4A2] hover:text-[#C95B4A]"
                      aria-label="삭제"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. 기숙사 챙길 것 / 부탁할 것 체크리스트 */}
      <section className="doodle-card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <CheckSquare className="w-4 h-4 text-[#5B8C64]" />
            <h2 className="font-bold text-sm text-[#4A3B2C]">기숙사 챙길 것 · 부탁해요</h2>
          </div>
          <span className="text-[11px] text-[#8F7C68]">
            {packing.filter((p) => p.checked).length}/{packing.length} 완료
          </span>
        </div>

        <form onSubmit={handleAddPacking} className="flex items-center gap-2 w-full min-w-0">
          <input
            type="text"
            value={packingInput}
            onChange={(e) => setPackingInput(e.target.value)}
            placeholder="예: 우산, 영양제, 체육복 빨래, 참고서..."
            className="flex-1 min-w-0 w-full px-3.5 py-2 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#5B8C64]"
          />
          <button
            type="submit"
            className="px-3.5 py-2 rounded-xl bg-[#5B8C64] text-white text-xs font-bold shrink-0 whitespace-nowrap active:scale-95"
          >
            추가
          </button>
        </form>

        <div className="space-y-1.5">
          {packing.map((item) => {
            const who = getMember(item.memberId);
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#EAE0D0]"
              >
                <button
                  type="button"
                  onClick={() => togglePackingItem(item.id)}
                  className="flex items-center gap-2.5 flex-1 text-left min-w-0"
                >
                  {item.checked ? (
                    <CheckSquare className="w-4 h-4 text-[#5B8C64] shrink-0" />
                  ) : (
                    <Square className="w-4 h-4 text-[#B6A593] shrink-0" />
                  )}
                  <span
                    className={`text-sm truncate ${
                      item.checked ? "line-through text-[#A69583]" : "text-[#4A3B2C]"
                    }`}
                  >
                    {item.itemText}
                  </span>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-white border border-[#E5D9C8] text-[#8F7C68]">
                    {who.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => deletePackingItem(item.id)}
                    className="p-1 text-[#C4B4A2] hover:text-[#C95B4A]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. 가족 쿠폰북 */}
      <section id="section-coupons" className="doodle-card p-4 space-y-3 scroll-mt-28">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Ticket className="w-4 h-4 text-[#C98A54]" />
            <h2 className="font-bold text-sm text-[#4A3B2C]">우리 가족 쿠폰북</h2>
          </div>
          <button
            type="button"
            onClick={openCouponModal}
            className="text-xs px-3 py-1 rounded-full bg-[#4A3B2C] text-[#FFFDF9] font-bold inline-flex items-center gap-1 active:scale-95"
          >
            <Plus className="w-3.5 h-3.5" />
            쿠폰 선물
          </button>
        </div>

        <div className="space-y-2.5">
          {shownCoupons.map((cp) => {
            const from = getMember(cp.fromId);
            const to = getMember(cp.toId);
            return (
              <div
                key={cp.id}
                className={`relative rounded-2xl border-2 border-dashed p-3.5 flex items-center justify-between gap-3 ${
                  cp.used
                    ? "bg-[#F5F0E8] border-[#D8CCBC] opacity-70"
                    : "bg-[#FFFBF0] border-[#E7C98A]"
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-2xl bg-white border border-[#EBDAB2] flex items-center justify-center text-2xl shrink-0">
                    {cp.emoji}
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-[#4A3B2C] truncate">{cp.title}</p>
                    {cp.description && (
                      <p className="text-xs text-[#7C6A58] truncate">{cp.description}</p>
                    )}
                    <p className="text-[10px] text-[#9A8875] mt-0.5">
                      {from.name} → {to.name}
                    </p>
                  </div>
                </div>

                {cp.used ? (
                  <span className="stamp-badge text-[11px] text-[#9A8875] border-[#B4A391] shrink-0">
                    사용완료
                  </span>
                ) : cp.toId === currentMemberId ? (
                  <button
                    type="button"
                    onClick={() => setConfirmUseCoupon({ id: cp.id, title: cp.title })}
                    className="shrink-0 px-3 py-1.5 rounded-full bg-[#D97B66] text-white text-xs font-bold inline-flex items-center gap-1 active:scale-95"
                  >
                    <Check className="w-3.5 h-3.5" />
                    쓰기
                  </button>
                ) : (
                  <span className="text-[10.5px] font-bold px-2.5 py-1 rounded-full bg-[#FAF6F0] border border-[#E5D9C8] text-[#8F7C68] shrink-0">
                    미사용
                  </span>
                )}
              </div>
            );
          })}
          {remainingCoupons > 0 && (
            <button
              type="button"
              onClick={() => setVisibleCouponCount((c) => c + 6)}
              className="w-full py-2.5 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] text-xs font-bold text-[#5C4B3B] active:scale-[0.99]"
            >
              이전 쿠폰 더 보기 ({remainingCoupons}개 남음) 🎟️
            </button>
          )}
        </div>
      </section>

      {/* 쿠폰 사용 확인 모달 */}
      {confirmUseCoupon && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setConfirmUseCoupon(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[24px] bg-[#FFFDF9] border-2 border-[#E5D9C8] p-5 shadow-2xl space-y-4 text-center"
          >
            <div className="text-3xl">🎟️</div>
            <div className="space-y-1">
              <h3 className="font-bold text-base text-[#4A3B2C]">쿠폰을 사용할까요?</h3>
              <p className="text-xs text-[#7C6A58] leading-relaxed">
                &lsquo;{confirmUseCoupon.title}&rsquo; 쿠폰을 사용하면 되돌릴 수 없어요!
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmUseCoupon(null)}
                className="flex-1 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E5D9C8] text-xs font-bold text-[#6E5C49]"
              >
                취소
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = confirmUseCoupon.id;
                  setConfirmUseCoupon(null);
                  void useCoupon(id);
                }}
                className="flex-1 py-2.5 rounded-xl bg-[#D97B66] text-white text-xs font-bold active:scale-95"
              >
                사용할래요!
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 쿠폰 선물 모달 */}
      {couponModalOpen && (
        <BottomSheet
          onClose={() => setCouponModalOpen(false)}
          onSubmit={handleAddCoupon}
          disabled={submittingCoupon}
          sheetClassName="max-h-[88dvh]"
          header={(requestClose) => (
            <div className="flex items-center justify-between px-5 pt-2 pb-2">
              <h3 className="font-bold text-base text-[#4A3B2C]">가족 쿠폰 선물하기 🎟️</h3>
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

            <div>
              <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">누구에게 줄까요?</label>
              <div className="flex gap-1.5">
                {members
                  .filter((m) => m.id !== currentMemberId)
                  .map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setCpTo(m.id)}
                      className={`flex-1 py-2 rounded-xl text-xs font-bold border ${
                        cpTo === m.id
                          ? "bg-[#4A3B2C] text-white border-[#4A3B2C]"
                          : "bg-[#FAF6F0] text-[#5C4B3B] border-[#E2D4C0]"
                      }`}
                    >
                      {m.name}
                    </button>
                  ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">인기 쿠폰 바로 고르기</label>
              <div className="flex flex-wrap gap-1.5">
                {COUPON_PRESETS.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    onClick={() => {
                      setCpEmoji(p.emoji);
                      setCpTitle(p.title);
                    }}
                    className="text-xs px-2.5 py-1 rounded-full bg-[#FAF6F0] border border-[#E5D9C8] text-[#5C4B3B]"
                  >
                    {p.emoji} {p.title}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 w-full min-w-0">
              <EmojiPickerButton
                value={cpEmoji}
                onChange={setCpEmoji}
                options={COUPON_EMOJIS}
                label="쿠폰 이모티콘 고르기"
              />
              <input
                type="text"
                value={cpTitle}
                onChange={(e) => setCpTitle(e.target.value)}
                required
                placeholder="쿠폰 이름"
                className="flex-1 min-w-0 w-full h-[42px] px-3 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
              />
            </div>

            <input
              type="text"
              value={cpDesc}
              onChange={(e) => setCpDesc(e.target.value)}
              placeholder="짧은 메시지 (예: 시험 보느라 고생했어!)"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm"
            />

            <button
              type="submit"
              className="w-full py-3 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm"
            >
              쿠폰 선물하기
            </button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
