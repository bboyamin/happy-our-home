"use client";

import React, { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  CheckCircle2,
  CircleAlert,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Send,
  Smartphone,
  Type,
  X,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import BottomSheet from "@/components/BottomSheet";
import PinModal from "@/components/PinModal";
import { FamilyMember, MemberId } from "@/types/family";

interface SettingsModalProps {
  onClose: () => void;
}

type FontScale = "sm" | "md" | "lg" | "xl";

const FONT_SCALE_OPTIONS: { id: FontScale; label: string }[] = [
  { id: "sm", label: "기본" },
  { id: "md", label: "약간 크게" },
  { id: "lg", label: "크게" },
  { id: "xl", label: "아주 크게" },
];

type PushState =
  | "checking"
  | "idle"
  | "loading"
  | "enabled"
  | "denied"
  | "insecure"
  | "ios-browser"
  | "unsupported";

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

function isIosDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

function isStandaloneMode(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

async function getReadyRegistration(timeoutMs = 8000): Promise<ServiceWorkerRegistration> {
  let reg = await navigator.serviceWorker.getRegistration();
  if (!reg) {
    reg = await navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
  }
  return await Promise.race([
    navigator.serviceWorker.ready,
    new Promise<ServiceWorkerRegistration>((_, reject) =>
      setTimeout(() => reject(new Error("SW_TIMEOUT")), timeoutMs)
    ),
  ]);
}

export function SettingsModal({ onClose }: SettingsModalProps) {
  const {
    currentMemberId,
    currentMember,
    members,
    selectMember,
    updateMemberPin,
    showToast,
  } = useFamily();
  const [pushState, setPushState] = useState<PushState>("checking");
  const [pushNotice, setPushNotice] = useState<string | null>(null);
  const [testingPush, setTestingPush] = useState(false);
  const [fontScale, setFontScale] = useState<FontScale>(() => {
    if (typeof window === "undefined") return "sm";
    const saved = localStorage.getItem("happy_home_font_scale");
    if (saved === "sm" || saved === "md" || saved === "lg" || saved === "xl") {
      return saved;
    }
    return "sm";
  });

  const handleFontScaleChange = (next: FontScale) => {
    setFontScale(next);
    if (typeof window !== "undefined") {
      localStorage.setItem("happy_home_font_scale", next);
      document.documentElement.dataset.fontScale = next;
    }
    const label = FONT_SCALE_OPTIONS.find((o) => o.id === next)?.label || "기본";
    showToast(`글씨 크기를 '${label}'로 바꿨어요`);
  };
  const [pinModalState, setPinModalState] = useState<{
    member: FamilyMember;
    mode: "verify" | "setup" | "change";
  } | null>(null);
  const [status, setStatus] = useState<{
    supabase: boolean;
    googleDrive: boolean;
    upstageAi: boolean;
    webPush: boolean;
    solarModel: string;
  } | null>(null);
  const [appVersion, setAppVersion] = useState<{ version: string; buildId: string } | null>(null);

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then(setStatus)
      .catch(() => {});

    fetch("/api/version", { cache: "no-store" })
      .then((r) => r.json())
      .then(setAppVersion)
      .catch(() => {});

    const detectPushState = async () => {
      if (typeof window === "undefined") return;

      if (!window.isSecureContext) {
        setPushState("insecure");
        return;
      }

      if (isIosDevice() && !isStandaloneMode()) {
        setPushState("ios-browser");
        return;
      }

      if (
        !("Notification" in window) ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        setPushState("unsupported");
        return;
      }

      if (Notification.permission === "denied") {
        setPushState("denied");
        return;
      }

      if (Notification.permission === "granted") {
        try {
          const reg = await getReadyRegistration(4000);
          const existing = await reg.pushManager.getSubscription();
          if (existing) {
            // 로컬 구독이 살아있다면 서버 DB에도 현재 멤버 기준으로 조용히 동기화 유지
            if (currentMemberId) {
              void fetch("/api/push/subscribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  memberId: currentMemberId,
                  subscription: existing.toJSON(),
                }),
              }).catch(() => {});
            }
            setPushState("enabled");
            return;
          }
        } catch {
          // 구독 확인 실패 시 다시 켤 수 있도록 idle로
        }
      }

      setPushState("idle");
    };

    void detectPushState();
  }, [currentMemberId]);

  const syncSubscriptionToMember = async (memberId: MemberId) => {
    if (
      typeof window === "undefined" ||
      !window.isSecureContext ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const existing = await reg?.pushManager.getSubscription();
      if (existing) {
        await fetch("/api/push/subscribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            memberId,
            subscription: existing.toJSON(),
          }),
        });
      }
    } catch {
      // ignore background sync error
    }
  };

  const handleEnablePush = async () => {
    setPushNotice(null);

    if (pushState === "insecure") {
      setPushNotice("로컬 http:// 주소에서는 브라우저 보안상 알림이 제한돼요. Vercel(https://) 배포 후 바로 켤 수 있어요!");
      return;
    }
    if (pushState === "ios-browser") {
      setPushNotice("아이폰은 Safari 하단 공유(↑) → '홈 화면에 추가'로 설치한 앱에서 열어야 알림을 켤 수 있어요!");
      return;
    }
    if (typeof Notification !== "undefined" && Notification.permission === "denied") {
      setPushState("denied");
      setPushNotice("브라우저/기기 설정에서 알림이 차단되어 있어요. 설정에서 이 사이트 알림을 허용으로 바꾼 뒤 다시 눌러주세요.");
      return;
    }
    if (pushState === "unsupported") {
      setPushNotice("이 브라우저에서는 웹 푸시 알림을 지원하지 않아요.");
      return;
    }

    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setPushNotice("VAPID 공개키가 설정되지 않았어요. 환경 변수(NEXT_PUBLIC_VAPID_PUBLIC_KEY)를 확인해 주세요.");
      return;
    }

    if (!currentMemberId) {
      setPushNotice("먼저 가족 프로필을 선택해 주세요.");
      return;
    }

    setPushState("loading");
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState(permission === "denied" ? "denied" : "idle");
        setPushNotice("알림 권한이 허용되지 않았어요.");
        return;
      }

      const reg = await getReadyRegistration();
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidKey),
        });
      }

      const res = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: currentMemberId,
          subscription: sub.toJSON(),
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "구독 저장 실패");
      }

      setPushState("enabled");
      showToast("이 폰에 가족 알림을 켰어요 🔔");
    } catch (err) {
      console.error("[handleEnablePush]", err);
      setPushState("idle");
      const msg =
        err instanceof Error && err.message === "SW_TIMEOUT"
          ? "서비스 워커 준비가 지연되고 있어요. 앱을 새로고침한 뒤 다시 시도해 주세요."
          : err instanceof Error && err.message
          ? err.message
          : "알림 설정 중 문제가 발생했어요. 다시 시도해 주세요.";
      setPushNotice(msg);
    }
  };

  const handleDisablePush = async () => {
    setPushNotice(null);
    setPushState("loading");
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        const res = await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        });
        if (!res.ok) {
          setPushNotice("기기 구독은 해제됐지만 서버 동기화에 일시 오류가 있었어요. 잠시 후 자동 정리됩니다.");
        }
      }
      setPushState("idle");
      showToast("이 기기의 가족 알림을 껐어요");
    } catch {
      setPushState("enabled");
      setPushNotice("알림 해제 중 문제가 발생했어요.");
    }
  };

  const handleTestPush = async () => {
    if (!currentMemberId || testingPush) return;
    setTestingPush(true);
    setPushNotice(null);
    try {
      const res = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "행복한 우리집 테스트 알림 🔔",
          message: "알림이 정상적으로 잘 도착했어요! 이제 가족 소식을 바로 받아볼 수 있어요.",
          targetMemberId: currentMemberId,
          url: "/?tab=home",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (data.sent > 0) {
        showToast("테스트 알림을 보냈어요! 상단 알림을 확인해 보세요 🔔");
      } else {
        setPushNotice("전송된 기기가 없어요. 알림을 껐다가 다시 켜서 재등록해 보세요.");
      }
    } catch {
      setPushNotice("테스트 알림 전송에 실패했어요.");
    } finally {
      setTestingPush(false);
    }
  };

  return (
    <BottomSheet
      onClose={onClose}
      sheetClassName="max-h-[88vh]"
      headerClassName="border-b border-dashed border-[#E6D9C5] bg-[#FAF4E8]"
      header={(requestClose) => (
        <div className="flex items-center justify-between px-5 pt-2 pb-3.5">
          <h3 className="font-bold text-base text-[#4A3B2C]">행복한 우리집 설정</h3>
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
      <div className="overflow-y-auto p-5 modal-bottom-safe space-y-5">
        {/* 프로필 빠른 전환 (4자리 PIN 보호) */}
        <div className="space-y-2">
          <h4 className="text-xs font-bold text-[#7C6A58] inline-flex items-center gap-1">
            <RefreshCw className="w-3.5 h-3.5" />
            프로필 전환 (4자리 PIN 확인)
          </h4>
          <div className="grid grid-cols-4 gap-2">
            {members.map((m) => {
              const isCurrent = m.id === currentMemberId;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    if (isCurrent) return;
                    setPinModalState({
                      member: m,
                      mode: m.pinCode ? "verify" : "setup",
                    });
                  }}
                  className={`relative flex flex-col items-center py-2.5 rounded-2xl border-2 transition-all active:scale-95 ${
                    isCurrent
                      ? "border-[#D97B66] bg-[#FDF1EE]"
                      : "border-[#EAE0D0] bg-[#FAF6F0]"
                  }`}
                >
                  {m.pinCode && !isCurrent && (
                    <Lock className="w-3 h-3 text-[#A69583] absolute top-1.5 right-1.5" />
                  )}
                  <AnimalAvatar animalType={m.animalType} avatarUrl={m.avatarUrl} size={42} />
                  <span className="text-xs font-bold text-[#4A3B2C] mt-1">{m.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 내 4자리 PIN 번호 관리 */}
        {currentMember && (
          <div className="p-3.5 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <KeyRound className="w-4 h-4 text-[#8F6540] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#4A3B2C] truncate">
                  {currentMember.name} 4자리 PIN 잠금
                </p>
                <p className="text-[11px] text-[#8F7C68]">
                  {currentMember.pinCode
                    ? "다른 기기나 프로필 전환 시 보호 중이에요"
                    : "아직 설정 전이에요 · 지금 4자리를 정해보세요"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                setPinModalState({
                  member: currentMember,
                  mode: currentMember.pinCode ? "change" : "setup",
                })
              }
              className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#FFFDF9] border border-[#DCCBB5] text-[#4A3B2C] shrink-0 active:scale-95"
            >
              {currentMember.pinCode ? "PIN 변경" : "PIN 설정"}
            </button>
          </div>
        )}

        {/* 글씨 크기 조절 (기기별 개별 저장) */}
        <div className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Type className="w-4 h-4 text-[#8F6540] shrink-0" />
              <span className="text-sm font-bold text-[#4A3B2C] truncate">앱 글씨 크기</span>
            </div>
            <span className="text-[11px] text-[#8F7C68] shrink-0">내 폰에만 적용</span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {FONT_SCALE_OPTIONS.map((opt) => {
              const active = fontScale === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handleFontScaleChange(opt.id)}
                  className={`py-2 px-1 rounded-xl text-[11px] font-bold border transition-all active:scale-95 whitespace-nowrap ${
                    active
                      ? "bg-[#4A3B2C] text-[#FFFDF9] border-[#4A3B2C]"
                      : "bg-[#FFFDF9] text-[#5C4B3B] border-[#E2D4C0]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <p className="readable-body text-sm text-[#4A3B2C] bg-[#FFFDF9] px-3 py-2 rounded-xl border border-[#EAE0D0] leading-relaxed">
            미리보기: 오늘도 행복한 우리집에서 따뜻한 마음을 나눠요 🏡
          </p>
        </div>

        {/* PWA 웹 푸시 알림 */}
        <div className="p-4 rounded-2xl bg-[#FAF6F0] border border-[#E5D9C8] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Bell className="w-4 h-4 text-[#D97B66] shrink-0" />
              <span className="text-sm font-bold text-[#4A3B2C] truncate">가족 푸시 알림</span>
            </div>

            {pushState === "checking" || pushState === "loading" ? (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#8F7C68] px-3 py-1.5 rounded-full bg-[#EFE7DB]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                확인 중
              </span>
            ) : pushState === "enabled" ? (
              <span className="text-xs font-bold text-[#487A51] bg-[#E5F2E3] px-2.5 py-1 rounded-full shrink-0">
                켜짐 ✓
              </span>
            ) : pushState === "insecure" ? (
              <button
                type="button"
                onClick={handleEnablePush}
                className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#E8DFD1] text-[#7C6A58] shrink-0 active:scale-95"
              >
                배포 후 가능
              </button>
            ) : pushState === "ios-browser" ? (
              <button
                type="button"
                onClick={handleEnablePush}
                className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#E8DFD1] text-[#7C6A58] shrink-0 active:scale-95"
              >
                홈 화면 추가 필요
              </button>
            ) : pushState === "denied" ? (
              <button
                type="button"
                onClick={handleEnablePush}
                className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#FCE9E4] text-[#C45D4B] shrink-0 active:scale-95"
              >
                권한 차단됨
              </button>
            ) : (
              <button
                type="button"
                onClick={handleEnablePush}
                className="text-xs font-bold px-3 py-1.5 rounded-full bg-[#4A3B2C] text-white shrink-0 active:scale-95"
              >
                알림 켜기
              </button>
            )}
          </div>

          {pushState === "enabled" && (
            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                disabled={testingPush}
                onClick={handleTestPush}
                className="flex-1 inline-flex items-center justify-center gap-1.5 text-xs font-bold py-2 rounded-xl bg-[#FFFDF9] border border-[#DCCBB5] text-[#4A3B2C] active:scale-95 disabled:opacity-60"
              >
                {testingPush ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5 text-[#D97B66]" />
                )}
                내 폰으로 테스트 알림
              </button>
              <button
                type="button"
                onClick={handleDisablePush}
                className="inline-flex items-center justify-center gap-1 text-xs font-bold px-3 py-2 rounded-xl bg-[#FDF0ED] text-[#C45D4B] active:scale-95"
              >
                <BellOff className="w-3.5 h-3.5" />
                끄기
              </button>
            </div>
          )}

          {pushNotice && (
            <div className="text-[11px] font-medium text-[#A84A3A] bg-[#FDF1EE] border border-[#F0CFC7] px-3 py-2 rounded-xl leading-relaxed">
              {pushNotice}
            </div>
          )}

          <p className="text-[11px] text-[#7C6A58] leading-relaxed">
            마음 보내기, 새 엽서, 주말 메뉴 찜, 새 사진이 올라오면 폰으로 바로 알려드려요.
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

        {/* 앱 버전 정보 */}
        {appVersion && (
          <p className="text-center text-[11px] text-[#A69583] pt-1">
            행복한 우리집 v{appVersion.version} · 빌드 {appVersion.buildId}
          </p>
        )}
      </div>

      {pinModalState && (
        <PinModal
          member={pinModalState.member}
          mode={pinModalState.mode}
          onClose={() => setPinModalState(null)}
          onSuccess={async (newPin) => {
            const { member, mode } = pinModalState;
            if (newPin) {
              const ok = await updateMemberPin(member.id, newPin);
              if (!ok) return;
            }
            setPinModalState(null);
            if (mode !== "change" && member.id !== currentMemberId) {
              selectMember(member.id);
              void syncSubscriptionToMember(member.id);
              showToast(`${member.name} 프로필로 전환했어요`);
              onClose();
            }
          }}
        />
      )}
    </BottomSheet>
  );
}
