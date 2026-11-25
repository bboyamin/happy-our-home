"use client";

import React, { useState } from "react";
import { Lock } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import PinModal from "@/components/PinModal";
import { FamilyMember } from "@/types/family";

export function ProfileGate() {
  const { members, selectMember, updateMemberPin } = useFamily();
  const [selectedForPin, setSelectedForPin] = useState<FamilyMember | null>(null);

  return (
    <div className="min-h-dvh diary-paper-bg flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="inline-flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon.svg"
            alt="행복한 우리집"
            className="w-20 h-20 rounded-[24px] shadow-md mb-3 animate-float-slow"
          />
          <h1 className="font-hand text-4xl font-bold text-[#4A3B2C] tracking-tight">
            행복한 우리집
          </h1>
          <p className="text-sm text-[#7C6A58] mt-1.5">
            우리 네 가족만의 따뜻한 작은 집이에요 🏡
          </p>
        </div>

        <div className="doodle-card washi-tape p-5 pt-6">
          <p className="text-sm font-medium text-[#5C4B3B] mb-4">
            내 프로필을 골라 입장해 주세요!
            <br />
            <span className="text-xs text-[#8F7C68]">
              각자 4자리 PIN으로 안전하게 지켜져요 🔒
            </span>
          </p>

          <div className="grid grid-cols-2 gap-3.5">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedForPin(m)}
                className="relative group flex flex-col items-center p-4 rounded-2xl bg-[#FAF6F0] border-2 border-[#E6D9C7] hover:border-[#D99B88] hover:bg-[#FFF9F5] transition-all active:scale-95"
              >
                {m.pinCode && (
                  <span
                    className="absolute top-2.5 right-2.5 text-[#A69583]"
                    title="PIN 보호됨"
                  >
                    <Lock className="w-3.5 h-3.5" />
                  </span>
                )}
                <AnimalAvatar
                  animalType={m.animalType}
                  avatarUrl={m.avatarUrl}
                  size={64}
                  className="group-hover:scale-105 transition-transform"
                />
                <span className="mt-2.5 text-base font-bold text-[#4A3B2C]">
                  {m.name}
                </span>
                <span className="text-[11px] text-[#8F7C68] mt-0.5">
                  {m.roleLabel}
                </span>
              </button>
            ))}
          </div>
        </div>

        <p className="font-hand text-sm text-[#9A8875]">
          내 폰에서는 한 번만 입장하면 계속 유지돼요 ✨
        </p>
      </div>

      {selectedForPin && (
        <PinModal
          member={selectedForPin}
          mode={selectedForPin.pinCode ? "verify" : "setup"}
          onClose={() => setSelectedForPin(null)}
          onSuccess={async (newPin) => {
            const target = selectedForPin;
            if (newPin) {
              const ok = await updateMemberPin(target.id, newPin);
              if (!ok) return;
            }
            // 기존 기기의 웹 푸시 구독이 있으면 새로 입장한 가족 멤버로 동기화
            if (
              typeof window !== "undefined" &&
              window.isSecureContext &&
              "serviceWorker" in navigator &&
              "PushManager" in window
            ) {
              void navigator.serviceWorker
                .getRegistration()
                .then((reg) => reg?.pushManager.getSubscription())
                .then((sub) => {
                  if (!sub) return;
                  return fetch("/api/push/subscribe", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      memberId: target.id,
                      subscription: sub.toJSON(),
                    }),
                  });
                })
                .catch(() => {});
            }
            setSelectedForPin(null);
            selectMember(target.id);
          }}
        />
      )}
    </div>
  );
}
