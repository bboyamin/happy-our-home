"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, X } from "lucide-react";

interface EmojiPickerButtonProps {
  value: string;
  onChange: (emoji: string) => void;
  options: string[];
  label?: string;
}

export default function EmojiPickerButton({
  value,
  onChange,
  options,
  label = "이모티콘 선택",
}: EmojiPickerButtonProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={label}
        aria-expanded={open}
        className="h-[42px] px-2.5 shrink-0 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] hover:border-[#C98A54] flex items-center justify-center gap-1 transition-colors active:scale-95"
      >
        <span className="text-xl leading-none">{value || options[0]}</span>
        <ChevronDown className="w-3.5 h-3.5 text-[#8F7C68]" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[80] bg-[#3B2E22]/35 backdrop-blur-[1px] flex items-center justify-center p-4"
            onClick={() => setOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="animate-pop-in w-full max-w-[300px] p-4 rounded-3xl bg-[#FFFDF9] border-2 border-[#E5D9C8] shadow-2xl space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#4A3B2C]">{label}</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="p-1 rounded-full hover:bg-[#FAF6F0] text-[#8F7C68]"
                  aria-label="닫기"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {options.map((em) => {
                  const selected = em === value;
                  return (
                    <button
                      key={em}
                      type="button"
                      onClick={() => {
                        onChange(em);
                        setOpen(false);
                      }}
                      className={`h-10 rounded-xl text-2xl flex items-center justify-center transition-transform active:scale-90 ${
                        selected
                          ? "bg-[#FADCD5] ring-2 ring-[#D97B66]"
                          : "bg-[#FAF6F0] hover:bg-[#F3E9DC]"
                      }`}
                    >
                      {em}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
