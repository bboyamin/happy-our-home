"use client";

import React, { useEffect, useRef, useState } from "react";
import { Delete, Lock, ShieldCheck, X } from "lucide-react";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import { FamilyMember } from "@/types/family";

interface PinModalProps {
  member: FamilyMember;
  mode: "verify" | "setup" | "change";
  onSuccess: (newPin?: string) => void | Promise<void>;
  onClose: () => void;
}

type Step = "verify-current" | "enter-new" | "confirm-new";

export default function PinModal({
  member,
  mode,
  onSuccess,
  onClose,
}: PinModalProps) {
  const initialStep: Step =
    mode === "verify"
      ? "verify-current"
      : mode === "change" && member.pinCode
      ? "verify-current"
      : "enter-new";

  const [step, setStep] = useState<Step>(initialStep);
  const [digits, setDigits] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const submitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
    };
  }, [onClose]);

  const getTitle = () => {
    if (step === "verify-current") {
      return mode === "change"
        ? "현재 4자리 PIN을 입력해 주세요"
        : `${member.name} 프로필 4자리 PIN 입력`;
    }
    if (step === "enter-new") {
      return mode === "change"
        ? "새로 사용할 4자리 PIN 입력"
        : `${member.name}의 4자리 PIN 만들기`;
    }
    return "확인을 위해 한 번 더 입력해 주세요";
  };

  const getSubtitle = () => {
    if (step === "verify-current") {
      return mode === "change"
        ? "본인 확인 후 새 번호로 바꿀 수 있어요"
        : "다른 가족의 비밀 엽서를 지켜주는 나만의 번호예요";
    }
    if (step === "enter-new") {
      return "내 폰에서는 한 번만 입력하면 계속 유지돼요";
    }
    return "방금 입력한 4자리 숫자를 똑같이 눌러주세요";
  };

  const handleComplete = async (entered: string) => {
    if (submitting) return;

    if (step === "verify-current") {
      if (entered === member.pinCode) {
        if (mode === "verify") {
          setSubmitting(true);
          try {
            await onSuccess();
          } finally {
            setSubmitting(false);
          }
        } else {
          setDigits("");
          setError(null);
          setStep("enter-new");
        }
      } else {
        setError("PIN 번호가 일치하지 않아요. 다시 입력해 주세요.");
        setDigits("");
      }
      return;
    }

    if (step === "enter-new") {
      setFirstPin(entered);
      setDigits("");
      setError(null);
      setStep("confirm-new");
      return;
    }

    if (step === "confirm-new") {
      if (entered === firstPin) {
        setSubmitting(true);
        try {
          await onSuccess(entered);
        } finally {
          setSubmitting(false);
          setDigits("");
        }
      } else {
        setError("처음 입력한 번호와 달라요. 다시 설정해 주세요.");
        setFirstPin("");
        setDigits("");
        setStep("enter-new");
      }
    }
  };

  const handleDigit = (num: string) => {
    if (submitting || digits.length >= 4) return;
    setError(null);
    const next = digits + num;
    setDigits(next);
    if (next.length === 4) {
      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current);
      }
      submitTimerRef.current = window.setTimeout(() => {
        submitTimerRef.current = null;
        void handleComplete(next);
      }, 120);
    }
  };

  const handleBackspace = () => {
    if (submitting || digits.length === 0) return;
    if (submitTimerRef.current !== null) {
      window.clearTimeout(submitTimerRef.current);
      submitTimerRef.current = null;
    }
    setError(null);
    setDigits((prev) => prev.slice(0, -1));
  };

  const keypad = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "back"];

  return (
    <div
      className="fixed inset-0 z-[70] bg-[#3B2E22]/55 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-pop-in w-full max-w-[330px] bg-[#FFFDF9] rounded-[28px] border-2 border-[#E5D9C8] p-5 shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8F6540]">
            {step === "verify-current" ? (
              <Lock className="w-3.5 h-3.5" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5 text-[#5B8C64]" />
            )}
            <span>프로필 PIN 잠금</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-full hover:bg-[#FAF6F0] text-[#7C6A58]"
            aria-label="닫기"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 대상 프로필 + 안내 */}
        <div className="flex flex-col items-center text-center space-y-1.5">
          <AnimalAvatar
            animalType={member.animalType}
            avatarUrl={member.avatarUrl}
            size={54}
          />
          <h3 className="font-bold text-sm text-[#4A3B2C] pt-1">{getTitle()}</h3>
          <p className="text-[11px] text-[#8F7C68]">{getSubtitle()}</p>
        </div>

        {/* 4자리 도트 인디케이터 */}
        <div className="flex items-center justify-center gap-3.5 py-1">
          {[0, 1, 2, 3].map((idx) => {
            const filled = idx < digits.length;
            return (
              <div
                key={idx}
                className={`w-4 h-4 rounded-full border-2 transition-all ${
                  filled
                    ? "bg-[#4A3B2C] border-[#4A3B2C] scale-110"
                    : "bg-[#FAF6F0] border-[#D6C7B2]"
                }`}
              />
            );
          })}
        </div>

        {error && (
          <p className="text-center text-xs font-medium text-[#C45D4B] bg-[#FDF1EE] py-1.5 px-3 rounded-xl">
            {error}
          </p>
        )}

        {/* 숫자 키패드 */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          {keypad.map((key, idx) => {
            if (key === "") {
              return <div key={`empty-${idx}`} />;
            }
            if (key === "back") {
              return (
                <button
                  key="back"
                  type="button"
                  disabled={submitting || digits.length === 0}
                  onClick={handleBackspace}
                  aria-label="지우기"
                  className="h-12 rounded-2xl bg-[#FAF6F0] border border-[#EAE0D0] flex items-center justify-center text-[#7C6A58] active:scale-95 disabled:opacity-40"
                >
                  <Delete className="w-5 h-5" />
                </button>
              );
            }
            return (
              <button
                key={key}
                type="button"
                disabled={submitting}
                onClick={() => handleDigit(key)}
                className="h-12 rounded-2xl bg-[#FAF6F0] hover:bg-[#F3E9DC] border border-[#EAE0D0] text-lg font-bold text-[#4A3B2C] active:scale-95 transition-transform"
              >
                {key}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

