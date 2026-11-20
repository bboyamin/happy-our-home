"use client";

import React, { useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import { FAMILY_VERSES, getTodayDateString, getTodayVerseIndex } from "@/data/familyVerses";

const THEME_PILL_STYLE: Record<string, string> = {
  love: "bg-[#FADCD5] text-[#8A3F32]",
  parent: "bg-[#FBF0C4] text-[#7D5B1C]",
  child: "bg-[#DCECD9] text-[#35633C]",
  protection: "bg-[#DBE8F6] text-[#2F557D]",
  harmony: "bg-[#E8E0F4] text-[#57417B]",
};

export function DailyVerseCard() {
  const todayIdx = getTodayVerseIndex();
  const todayStr = getTodayDateString();
  const todayVerse = FAMILY_VERSES[todayIdx];

  const [modalOpen, setModalOpen] = useState(false);
  const [browseIdx, setBrowseIdx] = useState(todayIdx);

  const activeVerse = FAMILY_VERSES[browseIdx];

  const handlePrev = () => {
    setBrowseIdx((i) => (i - 1 + FAMILY_VERSES.length) % FAMILY_VERSES.length);
  };
  const handleNext = () => {
    setBrowseIdx((i) => (i + 1) % FAMILY_VERSES.length);
  };

  return (
    <>
      {/* 첫 화면 최상단: 성가대앱 스타일을 따뜻하게 녹여낸 오늘의 말씀 카드 */}
      <section
        onClick={() => {
          setBrowseIdx(todayIdx);
          setModalOpen(true);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            setBrowseIdx(todayIdx);
            setModalOpen(true);
          }
        }}
        className="relative doodle-card washi-tape-butter washi-tape p-5 pt-6 cursor-pointer transition-transform active:scale-[0.99] overflow-hidden bg-gradient-to-br from-[#FFFDF8] via-[#FFF9EE] to-[#FDF3E3]"
      >
        {/* 은은한 손그림 십자가 워터마크 */}
        <svg
          className="pointer-events-none absolute -right-2 -bottom-2 w-24 h-24 text-[#E8D5B7] opacity-40"
          viewBox="0 0 100 100"
          fill="none"
        >
          <path
            d="M50 14 V86 M26 38 H74"
            stroke="currentColor"
            strokeWidth="6"
            strokeLinecap="round"
          />
        </svg>

        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#4A3B2C] text-[#FFFDF9] text-xs font-medium whitespace-nowrap shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F5B971] animate-pulse" />
              오늘의 말씀
            </span>
            <span
              className={`text-[11px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                THEME_PILL_STYLE[todayVerse.theme] || "bg-[#F3EAE0] text-[#5C4B3B]"
              }`}
            >
              {todayVerse.themeLabel}
            </span>
          </div>
          <span className="font-hand text-sm text-[#8F7C68] whitespace-nowrap shrink-0">{todayStr}</span>
        </div>

        <p className="font-verse text-[16px] leading-[1.72] text-[#3E3024] font-bold mb-2.5 relative z-10">
          &ldquo;{todayVerse.text}&rdquo;
        </p>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-[#E6D9C5] relative z-10">
          <span className="font-verse text-xs font-bold text-[#9A6B42] truncate">
            — {todayVerse.ref} (개역개정)
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-[#7C6A58] bg-[#FFFDF9]/90 px-2.5 py-1 rounded-full border border-[#E5D9C8] whitespace-nowrap shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-[#C98A54]" />
            묵상 · 기도 보기
          </span>
        </div>
      </section>

      {/* 깊은 묵상 · 가족 기도문 모달 */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2E22]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="animate-pop-in w-full max-w-md bg-[#FFFDF9] rounded-t-[28px] sm:rounded-[26px] border-t-2 sm:border-2 border-[#E5D9C8] max-h-[88vh] flex flex-col overflow-hidden shadow-2xl"
          >
            {/* 헤더 */}
            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-dashed border-[#E6D9C5] bg-[#FAF4E8]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#C98A54]" />
                <span className="font-bold text-sm text-[#4A3B2C]">
                  {browseIdx === todayIdx ? `오늘의 말씀 (${todayStr})` : `가족 말씀 보기 (${browseIdx + 1}/${FAMILY_VERSES.length})`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-full hover:bg-[#EFE5D5] text-[#7C6A58]"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 본문 */}
            <div className="overflow-y-auto px-5 py-5 space-y-4">
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-semibold px-3 py-1 rounded-full ${
                    THEME_PILL_STYLE[activeVerse.theme] || "bg-[#F3EAE0] text-[#5C4B3B]"
                  }`}
                >
                  {activeVerse.themeLabel}
                </span>
                <span className="font-verse text-xs font-bold text-[#9A6B42]">
                  {activeVerse.ref}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#E7DAC6]">
                <p className="font-verse text-[17px] leading-[1.8] text-[#3B2D20] font-bold">
                  &ldquo;{activeVerse.text}&rdquo;
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-[#9A6B42] tracking-wide">
                  🌿 오늘의 한 줄 묵상
                </h4>
                <p className="text-sm leading-relaxed text-[#4A3B2C] bg-[#FFF9F2] p-3.5 rounded-xl border border-[#F0E3D1]">
                  {activeVerse.meditation}
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-[#5B8C64] tracking-wide">
                  🏡 부모와 자녀가 함께 나누는 깊은 묵상
                </h4>
                <p className="text-sm leading-relaxed text-[#4A3B2C]">
                  {activeVerse.deepMeditation}
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-xs font-bold text-[#B86352] tracking-wide">
                  🙏 우리 가족 기도문
                </h4>
                <p className="text-sm leading-relaxed text-[#5C4B3B] bg-[#FDF5F3] p-3.5 rounded-xl border border-[#F3D8D2] italic">
                  {activeVerse.prayer}
                </p>
              </div>
            </div>

            {/* 하단 이전/다음 말씀 탐색 */}
            <div className="flex items-center justify-between px-5 pt-3.5 modal-bottom-safe border-t border-[#E6D9C5] bg-[#FAF6F0]">
              <button
                type="button"
                onClick={handlePrev}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-[#FFFDF9] border border-[#DFD2BF] text-[#5C4B3B] active:scale-95"
              >
                <ChevronLeft className="w-4 h-4" />
                이전 말씀
              </button>
              {browseIdx !== todayIdx ? (
                <button
                  type="button"
                  onClick={() => setBrowseIdx(todayIdx)}
                  className="text-xs font-bold text-[#B86352] underline underline-offset-4"
                >
                  오늘 말씀으로
                </button>
              ) : (
                <span className="font-hand text-sm text-[#8F7C68]">가족 모두가 같은 말씀을 봐요</span>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-[#FFFDF9] border border-[#DFD2BF] text-[#5C4B3B] active:scale-95"
              >
                다음 말씀
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
