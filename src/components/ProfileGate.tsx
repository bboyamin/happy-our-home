"use client";

import React from "react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";

export function ProfileGate() {
  const { members, selectMember } = useFamily();

  return (
    <div className="min-h-dvh diary-paper-bg flex flex-col items-center justify-center px-6 py-10">
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="inline-flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icon.svg"
            alt="행복우리집"
            className="w-20 h-20 rounded-[24px] shadow-md mb-3 animate-float-slow"
          />
          <h1 className="font-hand text-4xl font-bold text-[#4A3B2C] tracking-tight">
            행복우리집
          </h1>
          <p className="text-sm text-[#7C6A58] mt-1.5">
            우리 네 가족만의 따뜻한 작은 집이에요 🏡
          </p>
        </div>

        <div className="doodle-card washi-tape p-5 pt-6">
          <p className="text-sm font-medium text-[#5C4B3B] mb-4">
            암호 없이 바로 들어오세요!
            <br />
            <span className="text-xs text-[#8F7C68]">오늘 접속한 내 프로필을 골라주세요</span>
          </p>

          <div className="grid grid-cols-2 gap-3.5">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMember(m.id)}
                className="group flex flex-col items-center p-4 rounded-2xl bg-[#FAF6F0] border-2 border-[#E6D9C7] hover:border-[#D99B88] hover:bg-[#FFF9F5] transition-all active:scale-95"
              >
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
          프로필 사진과 이름은 들어와서 언제든 바꿀 수 있어요 ✨
        </p>
      </div>
    </div>
  );
}
