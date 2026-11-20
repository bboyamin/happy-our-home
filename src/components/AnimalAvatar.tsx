"use client";

import React from "react";
import { AnimalType } from "@/types/family";

export const ANIMAL_OPTIONS: { type: AnimalType; label: string; bg: string }[] = [
  { type: "bear", label: "곰돌이", bg: "#F4E2D0" },
  { type: "rabbit", label: "토끼", bg: "#FCE5E3" },
  { type: "dog", label: "강아지", bg: "#FBF0CF" },
  { type: "cat", label: "고양이", bg: "#E5EEF9" },
  { type: "fox", label: "여우", bg: "#FBE3D1" },
  { type: "chick", label: "병아리", bg: "#FDF4C6" },
  { type: "panda", label: "팬더", bg: "#E6EFE6" },
  { type: "squirrel", label: "다람쥐", bg: "#F3E4D7" },
];

interface AnimalAvatarProps {
  animalType: AnimalType;
  avatarUrl?: string | null;
  size?: number;
  className?: string;
}

export function AnimalAvatar({
  animalType,
  avatarUrl,
  size = 56,
  className = "",
}: AnimalAvatarProps) {
  if (avatarUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`relative rounded-full overflow-hidden border-2 border-[#D8C5AE] bg-[#FFFDF9] shadow-sm shrink-0 ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl}
          alt="가족 프로필"
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const meta = ANIMAL_OPTIONS.find((a) => a.type === animalType) || ANIMAL_OPTIONS[0];

  return (
    <div
      style={{ width: size, height: size, backgroundColor: meta.bg }}
      className={`relative rounded-full border-2 border-[#D8C5AE] flex items-center justify-center overflow-hidden shadow-sm shrink-0 ${className}`}
    >
      <svg viewBox="0 0 80 80" width={size} height={size} fill="none">
        {animalType === "bear" && (
          <>
            <circle cx="22" cy="23" r="10" fill="#B68A65" stroke="#5C4B3B" strokeWidth="2.4" />
            <circle cx="58" cy="23" r="10" fill="#B68A65" stroke="#5C4B3B" strokeWidth="2.4" />
            <circle cx="22" cy="23" r="4.5" fill="#E6C3A5" />
            <circle cx="58" cy="23" r="4.5" fill="#E6C3A5" />
            <ellipse cx="40" cy="45" rx="23" ry="21" fill="#C79B74" stroke="#5C4B3B" strokeWidth="2.4" />
            <ellipse cx="40" cy="51" rx="10" ry="7.5" fill="#F5E5D5" />
            <circle cx="31" cy="41" r="2.6" fill="#4A3B2C" />
            <circle cx="49" cy="41" r="2.6" fill="#4A3B2C" />
            <ellipse cx="40" cy="47.5" rx="3.5" ry="2.4" fill="#5C4B3B" />
            <path d="M36 52 Q40 55.5 44 52" stroke="#5C4B3B" strokeWidth="2" strokeLinecap="round" />
            <circle cx="24" cy="48" r="3.5" fill="#F2A496" opacity="0.65" />
            <circle cx="56" cy="48" r="3.5" fill="#F2A496" opacity="0.65" />
          </>
        )}

        {animalType === "rabbit" && (
          <>
            <ellipse cx="29" cy="19" rx="6.5" ry="15" transform="rotate(-10 29 19)" fill="#FFFDF9" stroke="#5C4B3B" strokeWidth="2.3" />
            <ellipse cx="51" cy="19" rx="6.5" ry="15" transform="rotate(10 51 19)" fill="#FFFDF9" stroke="#5C4B3B" strokeWidth="2.3" />
            <ellipse cx="29" cy="20" rx="3" ry="9" transform="rotate(-10 29 20)" fill="#F9C5C0" />
            <ellipse cx="51" cy="20" rx="3" ry="9" transform="rotate(10 51 20)" fill="#F9C5C0" />
            <ellipse cx="40" cy="48" rx="22" ry="19" fill="#FFFDF9" stroke="#5C4B3B" strokeWidth="2.4" />
            <circle cx="31" cy="45" r="2.6" fill="#4A3B2C" />
            <circle cx="49" cy="45" r="2.6" fill="#4A3B2C" />
            <path d="M37 50 L40 52.5 L43 50" stroke="#5C4B3B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="24" cy="51" r="4" fill="#F7B3AD" opacity="0.7" />
            <circle cx="56" cy="51" r="4" fill="#F7B3AD" opacity="0.7" />
          </>
        )}

        {animalType === "dog" && (
          <>
            <ellipse cx="19" cy="41" rx="8" ry="14" transform="rotate(16 19 41)" fill="#D9A76A" stroke="#5C4B3B" strokeWidth="2.4" />
            <ellipse cx="61" cy="41" rx="8" ry="14" transform="rotate(-16 61 41)" fill="#D9A76A" stroke="#5C4B3B" strokeWidth="2.4" />
            <ellipse cx="40" cy="44" rx="22" ry="20" fill="#F4D39E" stroke="#5C4B3B" strokeWidth="2.4" />
            <ellipse cx="40" cy="50" rx="10" ry="7" fill="#FFF8EC" />
            <circle cx="31" cy="40" r="2.7" fill="#4A3B2C" />
            <circle cx="49" cy="40" r="2.7" fill="#4A3B2C" />
            <ellipse cx="40" cy="46.5" rx="3.4" ry="2.3" fill="#4A3B2C" />
            <path d="M36 51.5 Q40 55 44 51.5" stroke="#5C4B3B" strokeWidth="2" strokeLinecap="round" />
            <circle cx="24" cy="47" r="3.5" fill="#F3A694" opacity="0.6" />
            <circle cx="56" cy="47" r="3.5" fill="#F3A694" opacity="0.6" />
          </>
        )}

        {animalType === "cat" && (
          <>
            <path d="M20 35 L22 15 L36 27 Z" fill="#FFFDF8" stroke="#5C4B3B" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M60 35 L58 15 L44 27 Z" fill="#FFFDF8" stroke="#5C4B3B" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M23 30 L24 20 L31 27 Z" fill="#F7C5BE" />
            <path d="M57 30 L56 20 L49 27 Z" fill="#F7C5BE" />
            <ellipse cx="40" cy="46" rx="22" ry="19" fill="#FFFDF8" stroke="#5C4B3B" strokeWidth="2.4" />
            <circle cx="31" cy="43" r="2.6" fill="#4A3B2C" />
            <circle cx="49" cy="43" r="2.6" fill="#4A3B2C" />
            <path d="M36 49 Q38 51.5 40 49 Q42 51.5 44 49" stroke="#5C4B3B" strokeWidth="2" strokeLinecap="round" />
            <path d="M16 46 L24 47 M16 51 L24 50 M64 46 L56 47 M64 51 L56 50" stroke="#8C7762" strokeWidth="1.7" strokeLinecap="round" />
            <circle cx="25" cy="49" r="3.5" fill="#F6B2AA" opacity="0.65" />
            <circle cx="55" cy="49" r="3.5" fill="#F6B2AA" opacity="0.65" />
          </>
        )}

        {animalType === "fox" && (
          <>
            <path d="M19 36 L21 14 L36 27 Z" fill="#E8935B" stroke="#5C4B3B" strokeWidth="2.4" strokeLinejoin="round" />
            <path d="M61 36 L59 14 L44 27 Z" fill="#E8935B" stroke="#5C4B3B" strokeWidth="2.4" strokeLinejoin="round" />
            <ellipse cx="40" cy="46" rx="22" ry="18" fill="#EE9E67" stroke="#5C4B3B" strokeWidth="2.4" />
            <path d="M20 48 Q30 42 40 52 Q50 42 60 48 Q54 63 40 64 Q26 63 20 48 Z" fill="#FFF9F0" />
            <circle cx="31" cy="42" r="2.6" fill="#4A3B2C" />
            <circle cx="49" cy="42" r="2.6" fill="#4A3B2C" />
            <circle cx="40" cy="49" r="2.8" fill="#4A3B2C" />
          </>
        )}

        {animalType === "chick" && (
          <>
            <path d="M37 22 Q40 13 43 22" stroke="#E0A938" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="40" cy="45" r="21" fill="#FDE178" stroke="#5C4B3B" strokeWidth="2.4" />
            <circle cx="32" cy="42" r="2.6" fill="#4A3B2C" />
            <circle cx="48" cy="42" r="2.6" fill="#4A3B2C" />
            <path d="M36 48 L40 52 L44 48 Z" fill="#F18D4E" stroke="#5C4B3B" strokeWidth="1.8" strokeLinejoin="round" />
            <circle cx="25" cy="48" r="3.8" fill="#F5A694" opacity="0.65" />
            <circle cx="55" cy="48" r="3.8" fill="#F5A694" opacity="0.65" />
          </>
        )}

        {animalType === "panda" && (
          <>
            <circle cx="22" cy="23" r="9.5" fill="#4A3B2C" />
            <circle cx="58" cy="23" r="9.5" fill="#4A3B2C" />
            <ellipse cx="40" cy="45" rx="22" ry="20" fill="#FFFDF9" stroke="#5C4B3B" strokeWidth="2.4" />
            <ellipse cx="30" cy="42" rx="6" ry="5" transform="rotate(-15 30 42)" fill="#4A3B2C" />
            <ellipse cx="50" cy="42" rx="6" ry="5" transform="rotate(15 50 42)" fill="#4A3B2C" />
            <circle cx="30.5" cy="41.5" r="1.8" fill="#FFF" />
            <circle cx="49.5" cy="41.5" r="1.8" fill="#FFF" />
            <ellipse cx="40" cy="48" rx="3" ry="2" fill="#4A3B2C" />
            <path d="M36 52 Q40 55 44 52" stroke="#5C4B3B" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {animalType === "squirrel" && (
          <>
            <ellipse cx="24" cy="22" rx="7" ry="10" transform="rotate(-14 24 22)" fill="#C68B59" stroke="#5C4B3B" strokeWidth="2.3" />
            <ellipse cx="56" cy="22" rx="7" ry="10" transform="rotate(14 56 22)" fill="#C68B59" stroke="#5C4B3B" strokeWidth="2.3" />
            <ellipse cx="40" cy="46" rx="22" ry="19" fill="#D9A06F" stroke="#5C4B3B" strokeWidth="2.4" />
            <circle cx="24" cy="51" r="6.5" fill="#F5DFC9" />
            <circle cx="56" cy="51" r="6.5" fill="#F5DFC9" />
            <circle cx="31" cy="41" r="2.6" fill="#4A3B2C" />
            <circle cx="49" cy="41" r="2.6" fill="#4A3B2C" />
            <circle cx="40" cy="46.5" r="2.4" fill="#4A3B2C" />
            <path d="M37 51 Q40 54 43 51" stroke="#5C4B3B" strokeWidth="2" strokeLinecap="round" />
          </>
        )}
      </svg>
    </div>
  );
}
