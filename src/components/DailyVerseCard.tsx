"use client";

import React, { useEffect, useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, Sparkles, X } from "lucide-react";
import { FAMILY_VERSES, getTodayDateString, getTodayVerseIndex } from "@/data/familyVerses";
import BottomSheet from "@/components/BottomSheet";

type VerseLang = "ko" | "en" | "both";

const LANG_STORAGE_KEY = "happy_home_verse_lang";

const LANG_OPTIONS: { id: VerseLang; label: string }[] = [
  { id: "ko", label: "한글" },
  { id: "en", label: "NIV" },
  { id: "both", label: "함께" },
];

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
  const [lang, setLang] = useState<VerseLang>("ko");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === "ko" || saved === "en" || saved === "both") {
      setLang(saved);
    }
  }, []);

  const changeLang = (next: VerseLang, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setLang(next);
    if (typeof window !== "undefined") {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    }
  };

  const activeVerse = FAMILY_VERSES[browseIdx];

  const handlePrev = () => {
    setBrowseIdx((i) => (i - 1 + FAMILY_VERSES.length) % FAMILY_VERSES.length);
  };
  const handleNext = () => {
    setBrowseIdx((i) => (i + 1) % FAMILY_VERSES.length);
  };

  const renderLangToggle = (stopPropagation = false) => (
    <div
      onClick={(e) => stopPropagation && e.stopPropagation()}
      className="inline-flex items-center p-0.5 rounded-full bg-[#F2E9DB] border border-[#E3D5C0] shrink-0"
      role="group"
      aria-label="성경 번역 선택"
    >
      {LANG_OPTIONS.map((opt) => {
        const active = lang === opt.id;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={(e) => changeLang(opt.id, stopPropagation ? e : undefined)}
            className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold transition-all whitespace-nowrap ${
              active
                ? "bg-[#4A3B2C] text-[#FFFDF9] shadow-xs"
                : "text-[#7C6A58] hover:text-[#4A3B2C]"
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      {/* 첫 화면 최상단: 오늘의 말씀 카드 */}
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
          {renderLangToggle(true)}
        </div>

        <div className="mb-2.5 relative z-10 space-y-2">
          {(lang === "ko" || lang === "both") && (
            <p className="readable-body font-verse text-base leading-[1.72] text-[#3E3024] font-bold">
              &ldquo;{todayVerse.text}&rdquo;
            </p>
          )}
          {(lang === "en" || lang === "both") && todayVerse.textEn && (
            <p
              className={
                lang === "en"
                  ? "readable-body font-serif text-[0.97rem] leading-[1.68] text-[#3E3024] font-semibold"
                  : "readable-body font-serif text-[0.85rem] leading-[1.6] text-[#6B5846] pt-1.5 border-t border-dashed border-[#EADEC9]"
              }
            >
              &ldquo;{todayVerse.textEn}&rdquo;
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-dashed border-[#E6D9C5] relative z-10">
          <span className="font-verse text-xs font-bold text-[#9A6B42] truncate">
            {lang === "en"
              ? `— ${todayVerse.refEn || todayVerse.ref} (NIV)`
              : lang === "both"
              ? `— ${todayVerse.ref} · ${todayVerse.refEn || ""} (NIV)`
              : `— ${todayVerse.ref} (개역개정)`}
          </span>
          <span className="inline-flex items-center gap-1 text-xs text-[#7C6A58] bg-[#FFFDF9]/90 px-2.5 py-1 rounded-full border border-[#E5D9C8] whitespace-nowrap shrink-0">
            <BookOpen className="w-3.5 h-3.5 text-[#C98A54]" />
            묵상 · 기도
          </span>
        </div>
      </section>

      {/* 깊은 묵상 · 가족 기도문 모달 */}
      {modalOpen && (
        <BottomSheet
          onClose={() => setModalOpen(false)}
          containerClassName="p-0 sm:p-4"
          sheetClassName="max-h-[88vh] shadow-2xl"
          headerClassName="border-b border-dashed border-[#E6D9C5] bg-[#FAF4E8]"
          header={(requestClose) => (
            <div className="flex items-center justify-between px-5 pt-2 pb-3">
              <div className="flex items-center gap-2 min-w-0">
                <Sparkles className="w-4 h-4 text-[#C98A54] shrink-0" />
                <span className="font-bold text-sm text-[#4A3B2C] truncate">
                  {browseIdx === todayIdx
                    ? `오늘의 말씀 (${todayStr})`
                    : `가족 말씀 보기 (${browseIdx + 1}/${FAMILY_VERSES.length})`}
                </span>
              </div>
              <button
                type="button"
                onClick={requestClose}
                className="p-1.5 rounded-full hover:bg-[#EFE5D5] text-[#7C6A58] shrink-0"
                aria-label="닫기"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          )}
        >
          {/* 본문 */}
          <div className="overflow-y-auto px-5 py-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span
                className={`text-xs font-semibold px-3 py-1 rounded-full ${
                  THEME_PILL_STYLE[activeVerse.theme] || "bg-[#F3EAE0] text-[#5C4B3B]"
                }`}
              >
                {activeVerse.themeLabel}
              </span>
              {renderLangToggle(false)}
            </div>

            <div className="p-4 rounded-2xl bg-[#FAF6EE] border border-[#E7DAC6] space-y-2.5">
              {(lang === "ko" || lang === "both") && (
                <div>
                  <p className="font-verse text-[1.06rem] leading-[1.8] text-[#3B2D20] font-bold">
                    &ldquo;{activeVerse.text}&rdquo;
                  </p>
                  <p className="font-verse text-xs font-bold text-[#9A6B42] text-right mt-1">
                    — {activeVerse.ref} (개역개정)
                  </p>
                </div>
              )}

              {(lang === "en" || lang === "both") && activeVerse.textEn && (
                <div
                  className={
                    lang === "both" ? "pt-2.5 border-t border-dashed border-[#E2D4C0]" : ""
                  }
                >
                  <p
                    className={
                      lang === "en"
                        ? "font-serif text-[1.03rem] leading-[1.75] text-[#3B2D20] font-semibold"
                        : "font-serif text-[0.9rem] leading-[1.68] text-[#5C4B3B]"
                    }
                  >
                    &ldquo;{activeVerse.textEn}&rdquo;
                  </p>
                  <p className="font-serif text-xs font-semibold text-[#9A6B42] text-right mt-1">
                    — {activeVerse.refEn || activeVerse.ref} (NIV)
                  </p>
                </div>
              )}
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
        </BottomSheet>
      )}
    </>
  );
}
