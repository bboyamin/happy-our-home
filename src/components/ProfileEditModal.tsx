"use client";

import React, { useRef, useState } from "react";
import { Camera, Check, Trash2, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { ANIMAL_OPTIONS, AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import EmojiPickerButton from "@/components/EmojiPickerButton";
import { AnimalType, FamilyMember } from "@/types/family";

const STATUS_EMOJIS = [
  "🍀", "😊", "📚", "😴", "☕", "🍓",
  "🍫", "🏠", "❤️", "🌷", "🔥", "💪",
  "🎧", "🌧️", "☀️", "🏃", "😋", "✨",
];

interface ProfileEditModalProps {
  member: FamilyMember;
  onClose: () => void;
}

const STATUS_PRESETS = [
  { emoji: "📚", text: "야자 중! 파이팅" },
  { emoji: "😴", text: "오늘 좀 피곤해요" },
  { emoji: "🏠", text: "금요일아 얼른 와!" },
  { emoji: "🍀", text: "오늘 기분 최고!" },
  { emoji: "🍫", text: "당 충전 필요해요" },
  { emoji: "❤️", text: "우리 가족 보고 싶어" },
  { emoji: "☕", text: "잠시 쉬는 중" },
  { emoji: "🌷", text: "주말에 맛있는 거 먹자" },
];

async function resizeImageToDataUrl(file: File, maxDim = 280): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * scale);
        const h = Math.round(img.height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas not supported"));
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ProfileEditModal({ member, onClose }: ProfileEditModalProps) {
  const { updateMemberProfile } = useFamily();
  const [name, setName] = useState(member.name);
  const [animalType, setAnimalType] = useState<AnimalType>(member.animalType);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(member.avatarUrl || null);
  const [statusEmoji, setStatusEmoji] = useState(member.statusEmoji);
  const [statusText, setStatusText] = useState(member.statusText);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const resized = await resizeImageToDataUrl(file, 300);
      setAvatarUrl(resized);
    } catch {
      alert("사진을 불러오는 중 문제가 발생했어요.");
    } finally {
      e.target.value = "";
    }
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await updateMemberProfile(member.id, {
        name: name.trim() || member.name,
        animalType,
        avatarUrl,
        statusEmoji,
        statusText: statusText.trim(),
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet
      onClose={onClose}
      disabled={saving}
      sheetClassName="max-h-[90vh]"
      headerClassName="border-b border-dashed border-[#E6D9C5] bg-[#FAF4E8]"
      header={(requestClose) => (
        <div className="flex items-center justify-between px-5 pt-2 pb-3.5">
          <h3 className="font-bold text-base text-[#4A3B2C]">내 프로필 & 오늘 상태</h3>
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
      <div className="overflow-y-auto p-5 space-y-5">
          {/* 사진 / 캐릭터 미리보기 */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <AnimalAvatar animalType={animalType} avatarUrl={avatarUrl} size={86} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#4A3B2C] text-[#FFFDF9] flex items-center justify-center shadow-md border-2 border-[#FFFDF9]"
                title="내 사진 등록"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhotoChange}
            />
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs px-3 py-1.5 rounded-full bg-[#FAF6F0] border border-[#DCCBB5] text-[#5C4B3B] font-medium"
              >
                📷 내 사진 직접 올리기
              </button>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl(null)}
                  className="text-xs px-2.5 py-1.5 rounded-full bg-[#FDF0ED] text-[#C45D4B] inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  캐릭터로
                </button>
              )}
            </div>
          </div>

          {/* 이름 */}
          <div>
            <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">표시 이름</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={12}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#C98A54]"
            />
          </div>

          {/* 손그림 동물 캐릭터 선택 */}
          <div>
            <label className="block text-xs font-bold text-[#7C6A58] mb-2">
              손그림 동물 캐릭터 (사진 미등록 시 표시)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {ANIMAL_OPTIONS.map((opt) => (
                <button
                  key={opt.type}
                  type="button"
                  onClick={() => {
                    setAnimalType(opt.type);
                    setAvatarUrl(null);
                  }}
                  className={`flex flex-col items-center py-2 rounded-xl border transition-all ${
                    !avatarUrl && animalType === opt.type
                      ? "border-[#C98A54] bg-[#FDF5E8] scale-[1.03]"
                      : "border-[#EAE0D2] bg-[#FFFDF9]"
                  }`}
                >
                  <AnimalAvatar animalType={opt.type} size={40} />
                  <span className="text-[11px] text-[#5C4B3B] mt-1">{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* 오늘 내 상태 한 줄 */}
          <div>
            <label className="block text-xs font-bold text-[#7C6A58] mb-1.5">
              지금 내 상태 말풍선
            </label>
            <div className="flex items-center gap-2 w-full min-w-0 mb-2">
              <EmojiPickerButton
                value={statusEmoji}
                onChange={setStatusEmoji}
                options={STATUS_EMOJIS}
                label="상태 이모티콘 고르기"
              />
              <input
                type="text"
                value={statusText}
                onChange={(e) => setStatusText(e.target.value)}
                maxLength={32}
                placeholder="지금 기분이나 한 줄 안부를 적어주세요"
                className="flex-1 min-w-0 w-full h-[42px] px-3.5 rounded-xl bg-[#FAF6F0] border border-[#E2D4C0] text-sm text-[#4A3B2C] focus:outline-none focus:border-[#C98A54]"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STATUS_PRESETS.map((p) => (
                <button
                  key={p.text}
                  type="button"
                  onClick={() => {
                    setStatusEmoji(p.emoji);
                    setStatusText(p.text);
                  }}
                  className="text-xs px-2.5 py-1 rounded-full bg-[#FAF6F0] border border-[#E5D9C8] text-[#5C4B3B] hover:bg-[#F5EADC]"
                >
                  {p.emoji} {p.text}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-4 pt-4 modal-bottom-safe border-t border-[#E6D9C5] bg-[#FAF6F0]">
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="w-full py-3 rounded-2xl bg-[#4A3B2C] text-[#FFFDF9] font-bold text-sm inline-flex items-center justify-center gap-1.5 active:scale-[0.98] disabled:opacity-60"
          >
            <Check className="w-4 h-4" />
            {saving ? "저장하는 중..." : "저장하기"}
          </button>
        </div>
    </BottomSheet>
  );
}
