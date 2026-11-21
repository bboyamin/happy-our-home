"use client";

import React, { useEffect, useState } from "react";
import {
  Camera,
  Home,
  Mail,
  Settings,
  Sprout,
  UtensilsCrossed,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { ProfileGate } from "@/components/ProfileGate";
import { ProfileEditModal } from "@/components/ProfileEditModal";
import { SettingsModal } from "@/components/SettingsModal";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import { HomeTab } from "@/components/tabs/HomeTab";
import { MailboxTab } from "@/components/tabs/MailboxTab";
import { WeekendTab } from "@/components/tabs/WeekendTab";
import { AlbumTab } from "@/components/tabs/AlbumTab";
import { LoungeTab } from "@/components/tabs/LoungeTab";
import { AppTab } from "@/types/family";

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "우리집", icon: Home },
  { id: "mailbox", label: "우체통", icon: Mail },
  { id: "weekend", label: "주말준비", icon: UtensilsCrossed },
  { id: "album", label: "앨범", icon: Camera },
  { id: "lounge", label: "라운지", icon: Sprout },
];

const VALID_TABS: AppTab[] = ["home", "mailbox", "weekend", "album", "lounge"];

function parseTabParam(raw: string | null): AppTab | null {
  if (!raw) return null;
  return VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : null;
}

export function AppShell() {
  const { ready, currentMember, toastMessage, refreshData } = useFamily();
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // 알림 클릭으로 앱을 열었을 때 (?tab=album 등) 해당 메뉴로 바로 이동
  useEffect(() => {
    if (typeof window === "undefined") return;

    const applyTabFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = parseTabParam(params.get("tab"));
      if (tab) {
        setActiveTab(tab);
        setProfileEditOpen(false);
        setSettingsOpen(false);
        window.scrollTo({ top: 0, behavior: "smooth" });
        void refreshData();
        // 주소창 깔끔하게 정리
        window.history.replaceState({}, "", "/");
      }
    };

    applyTabFromUrl();

    // 백그라운드에 열려 있던 앱이 알림 클릭(postMessage)으로 돌아올 때 즉시 탭 전환
    const handleSwMessage = (event: MessageEvent) => {
      if (event.data?.type === "NAVIGATE_TAB") {
        const tab = parseTabParam(event.data.tab);
        if (tab) {
          setActiveTab(tab);
          setProfileEditOpen(false);
          setSettingsOpen(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
          void refreshData();
        }
      }
    };

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }
    window.addEventListener("popstate", applyTabFromUrl);

    return () => {
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
      window.removeEventListener("popstate", applyTabFromUrl);
    };
  }, [refreshData]);

  if (!ready) {
    return (
      <div className="min-h-dvh diary-paper-bg flex items-center justify-center">
        <div className="text-center space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="행복우리집" className="w-16 h-16 mx-auto animate-float-slow" />
          <p className="font-hand text-xl text-[#7C6A58]">행복우리집 문 여는 중...</p>
        </div>
      </div>
    );
  }

  if (!currentMember) {
    return <ProfileGate />;
  }

  return (
    <div className="min-h-dvh diary-paper-bg overflow-x-hidden">
      <div className="w-full max-w-md mx-auto min-h-dvh flex flex-col relative">
        {/* 상단 헤더 */}
        <header className="sticky top-0 z-30 bg-[#FAF6F0]/92 backdrop-blur-md border-b border-dashed border-[#E4D7C5] px-4 pb-2.5 header-safe flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="flex items-center gap-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="행복우리집" className="w-8 h-8 rounded-xl shadow-xs" />
            <span className="font-hand text-2xl font-bold text-[#4A3B2C] leading-none pt-0.5">
              행복우리집
            </span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setProfileEditOpen(true)}
              className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-[#FFFDF9] border border-[#E5D9C8] shadow-xs active:scale-95"
              title="내 프로필 및 상태 수정"
            >
              <AnimalAvatar
                animalType={currentMember.animalType}
                avatarUrl={currentMember.avatarUrl}
                size={26}
              />
              <span className="text-xs font-bold text-[#4A3B2C]">{currentMember.name}</span>
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="w-9 h-9 rounded-full bg-[#FFFDF9] border border-[#E5D9C8] flex items-center justify-center text-[#7C6A58] active:scale-95"
              aria-label="설정"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* 메인 콘텐츠 */}
        <main className="flex-1 px-4 pt-4 pb-safe">
          {activeTab === "home" && (
            <HomeTab onOpenProfileEdit={() => setProfileEditOpen(true)} />
          )}
          {activeTab === "mailbox" && <MailboxTab />}
          {activeTab === "weekend" && <WeekendTab />}
          {activeTab === "album" && <AlbumTab />}
          {activeTab === "lounge" && <LoungeTab />}
        </main>

        {/* 하단 5탭 네비게이션 */}
        <nav className="fixed bottom-0 left-0 right-0 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md bg-[#FFFDF9]/96 backdrop-blur-md border-t border-[#E6D9C5] nav-safe shadow-[0_-4px_16px_rgba(74,59,44,0.06)]">
            <div className="grid grid-cols-5 px-1.5 pt-1.5 pb-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all ${
                      active
                        ? "bg-[#FDF1EE] text-[#C96B57] font-bold"
                        : "text-[#8F7C68]"
                    }`}
                  >
                    <Icon className={`w-[19px] h-[19px] ${active ? "scale-105" : ""}`} />
                    <span className="text-[10px] leading-tight whitespace-nowrap">{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* 토스트 알림 */}
        {toastMessage && (
          <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold shadow-lg animate-pop-in whitespace-nowrap">
            {toastMessage}
          </div>
        )}

        {/* 모달들 */}
        {profileEditOpen && (
          <ProfileEditModal
            member={currentMember}
            onClose={() => setProfileEditOpen(false)}
          />
        )}
        {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
      </div>
    </div>
  );
}
