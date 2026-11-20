"use client";

import React, { useEffect, useState } from "react";
import { Bell, CheckCircle2, CircleAlert, RefreshCw, Smartphone, X } from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";

interface SettingsModalProps {
  onClose: () => void;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function SettingsModal({ onClose }: SettingsModalProps) {
  const { currentMemberId, members, selectMember, showToast } = useFamily();
  const [pushState, setPushState] = useState<"idle" | "enabled" | "unsupported" | "denied">("idle");
  const [status, setStatus] = useState<{
    supabase: boolean;
    googleDrive: boolean;
    upstageAi: boolean;
    webPush: boolean;
    solarModel: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => {});

    if (typeof window !== "undefined") {
      if (!("Notification" in window) || !("serviceWorker" in navigator)) {
        setPushState("unsupported");
      } else if (Notification.permission === "granted") {
        setPushState("enabled");
      } else if (Notification.permission === "denied") {
        setPushState("denied");
      }
    }
  }, []);

  const handleEnablePush = async () => {
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState("denied");
        return;
      }

      const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidKey) {
        showToast("알림 권한이 허용되었어요!");
        setPushState("enabled");
        return;
      }

      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidKey),
      });

      await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: currentMemberId,
          subscription: sub.toJSON(),
        }),
      });

      setPushState("enabled");
      showToast("이 폰에 가족 알림을 켰어요 🔔");
    } catch {
      alert("아이폰에서는 먼저 Safari 공유 버튼 → '홈 화면에 추가' 후 알림을 켤 수 있어요!");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#3B2E22]/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-pop-in w-full max-w-md bg-[#FFFDF9] rounded-t-[28px] sm:rounded-[26px] border-t-2 sm:border-2 border-[#E5D9C8] max-h-[88vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-dashed border-[#E6D9C5] bg-[#FAF4E8]">
          <h3 className="font-bold text-base text-[#4A3B2C]">행복우리집 설정</h3>
          <button type="button" onClick={onClose} className="p-1 text-[#7C6A58]">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 modal-bottom-safe space-y-5">
          {/* 프로필 빠른 전환 */}
          <div className="space-y-2">
            <h4 className="text-xs font-bold text-[#7C6A58] inline-flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" />
              프로필 전환 (암호 없이 바로 바꾸기)
            </h4>
            <div className="grid grid-cols-4 gap-2">
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    selectMember(m.id);
                    showToast(`${m.name} 프로필로 전환했어요`);
                    onClose();
                  }}
                  className={`flex flex-col items-center py-2.5 rounded-2xl border-2 transition-all ${
                    m.id === currentMemberId
                      ? "border-[#D97B66] bg-[#FDF1EE]"
                      : "border-[#EAE0D0] bg-[#FAF6F0]"
                  }`}
                >
                  <AnimalAvatar animalType={m.animalType} avatarUrl={m.avatarUrl} size={42} />
                  <span className="text-xs font-bold text-[#4A3B2C] mt-1">{m.name}</span>
                </button>
              ))}
            </div>
          </div>

          {/* PWA 웹 푸시 알림 */}
          <div className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#D97B66]" />
                <span className="text-sm font-bold text-[#4A3B2C]">가족 푸시 알림</span>
              </div>
              {pushState === "enabled" ? (
                <span className="text-xs font-bold text-[#487A51] bg-[#E5F2E3] px-2.5 py-0.5 rounded-full">
                  켜짐 ✓
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleEnablePush}
                  className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#4A3B2C] text-white"
                >
                  알림 켜기
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#7C6A58] leading-relaxed">
              찌르기, 새 엽서, 주말 메뉴 찜, 새 사진이 올라오면 폰으로 바로 알려드려요.
            </p>
            <div className="flex items-start gap-2 text-[11px] text-[#8F7C68] bg-white/80 p-2.5 rounded-xl border border-[#EAE0D0]">
              <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-[#5C86B0]" />
              <span>
                <strong>아이폰(iOS)</strong>에서는 Safari 하단 <strong>공유(↑) → 홈 화면에 추가</strong>로 앱 아이콘을 만든 뒤 열어서 알림을 켜주세요!
              </span>
            </div>
          </div>

          {/* 연동 상태 */}
          {status && (
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-[#7C6A58]">서비스 연동 상태</h4>
              <div className="space-y-1.5 text-xs">
                {[
                  { label: `Upstage AI (${status.solarModel})`, ok: status.upstageAi, hint: ".env.local 설정 완료" },
                  { label: "Supabase 실시간 가족 DB", ok: status.supabase, hint: "미연결 시 이 기기 미리보기 모드" },
                  { label: "Google Drive 사진/자료 저장", ok: status.googleDrive, hint: "미연결 시 미리보기 모드" },
                  { label: "PWA 웹 푸시 (VAPID)", ok: status.webPush, hint: "키 자동 생성 완료" },
                ].map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF6F0] border border-[#EAE0D0]"
                  >
                    <span className="font-medium text-[#4A3B2C]">{row.label}</span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
                        row.ok ? "text-[#487A51]" : "text-[#B48342]"
                      }`}
                    >
                      {row.ok ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          연결됨
                        </>
                      ) : (
                        <>
                          <CircleAlert className="w-3.5 h-3.5" />
                          {row.hint}
                        </>
                      )}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
