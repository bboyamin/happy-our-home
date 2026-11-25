"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  Gamepad2,
  GraduationCap,
  Home,
  Mail,
  RefreshCw,
  Settings,
  Sprout,
  UtensilsCrossed,
} from "lucide-react";
import { useFamily } from "@/context/FamilyContext";
import { ProfileGate } from "@/components/ProfileGate";
import { ProfileEditModal } from "@/components/ProfileEditModal";
import { SettingsModal } from "@/components/SettingsModal";
import BlockBlastModal from "@/components/BlockBlastModal";
import SuneungQuizModal from "@/components/SuneungQuizModal";
import { AnimalAvatar } from "@/components/AnimalAvatar";
import { HomeTab } from "@/components/tabs/HomeTab";
import { MailboxTab } from "@/components/tabs/MailboxTab";
import { WeekendTab } from "@/components/tabs/WeekendTab";
import { AlbumTab } from "@/components/tabs/AlbumTab";
import { LoungeTab } from "@/components/tabs/LoungeTab";
import { AppTab, MemberId } from "@/types/family";

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "우리집", icon: Home },
  { id: "mailbox", label: "우체통", icon: Mail },
  { id: "weekend", label: "주말준비", icon: UtensilsCrossed },
  { id: "album", label: "앨범", icon: Camera },
  { id: "lounge", label: "라운지", icon: Sprout },
];

const VALID_TABS: AppTab[] = ["home", "mailbox", "weekend", "album", "lounge"];
const NAV_IDB_NAME = "happy-home-nav-db";
const NAV_IDB_STORE = "nav";

interface PendingNavPayload {
  type?: string;
  tab?: string | null;
  section?: string | null;
  modal?: string | null;
  partner?: string | null;
  ts?: number;
}

function readAndClearPendingNavIdb(): Promise<PendingNavPayload | null> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(null);
        return;
      }
      const req = indexedDB.open(NAV_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(NAV_IDB_STORE)) {
          db.createObjectStore(NAV_IDB_STORE);
        }
      };
      req.onsuccess = () => {
        try {
          const db = req.result;
          const tx = db.transaction(NAV_IDB_STORE, "readwrite");
          const store = tx.objectStore(NAV_IDB_STORE);
          const getReq = store.get("pending");
          getReq.onsuccess = () => {
            const val = (getReq.result as PendingNavPayload | undefined) || null;
            if (val) {
              try {
                store.delete("pending");
              } catch {}
            }
            tx.oncomplete = () => {
              db.close();
              resolve(val);
            };
            tx.onerror = () => {
              db.close();
              resolve(val);
            };
          };
          getReq.onerror = () => {
            db.close();
            resolve(null);
          };
        } catch {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function clearPendingNavIdb(): void {
  try {
    if (typeof indexedDB === "undefined") return;
    const req = indexedDB.open(NAV_IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(NAV_IDB_STORE)) {
        db.createObjectStore(NAV_IDB_STORE);
      }
    };
    req.onsuccess = () => {
      try {
        const db = req.result;
        const tx = db.transaction(NAV_IDB_STORE, "readwrite");
        tx.objectStore(NAV_IDB_STORE).delete("pending");
        tx.oncomplete = () => db.close();
        tx.onerror = () => db.close();
      } catch {}
    };
  } catch {}
}

function parseTabParam(raw: string | null): AppTab | null {
  if (!raw) return null;
  return VALID_TABS.includes(raw as AppTab) ? (raw as AppTab) : null;
}

export function AppShell() {
  const { ready, currentMember, toastMessage, refreshData } = useFamily();
  const [activeTab, setActiveTab] = useState<AppTab>("home");
  const [pendingSection, setPendingSection] = useState<string | null>(null);
  const [requestedMailboxFilter, setRequestedMailboxFilter] = useState<{
    target: MemberId | "all";
    ts: number;
  } | null>(null);
  const [profileEditOpen, setProfileEditOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizInitialParentTab, setQuizInitialParentTab] = useState<"english" | "kids">("english");
  const [navHidden, setNavHidden] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const initialBuildIdRef = useRef<string | null>(null);
  const lastScrollYRef = useRef(0);
  const lastHandledNavTsRef = useRef<number>(0);
  const lastDeepLinkAtRef = useRef<number>(0);
  const activeTabRef = useRef<AppTab>("home");
  const pendingSectionRef = useRef<string | null>(null);
  const anyModalOpenRef = useRef(false);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    pendingSectionRef.current = pendingSection;
  }, [pendingSection]);

  useEffect(() => {
    anyModalOpenRef.current = profileEditOpen || settingsOpen || gameOpen || quizOpen;
  }, [profileEditOpen, settingsOpen, gameOpen, quizOpen]);

  // 스크롤 방향에 따라 하단 메뉴 스르륵 숨김/표시 (모달 열림·iOS 바운스 안전 처리)
  useEffect(() => {
    if (typeof window === "undefined") return;
    lastScrollYRef.current = window.scrollY;

    const handleScroll = () => {
      // 바텀시트/모달이 열려 body 스크롤이 잠긴 상태에서는 무시
      if (
        document.body.style.overflow === "hidden" ||
        profileEditOpen ||
        settingsOpen ||
        gameOpen ||
        quizOpen
      ) {
        return;
      }

      const currentY = Math.max(0, window.scrollY);
      const maxScroll = Math.max(
        0,
        document.documentElement.scrollHeight - window.innerHeight
      );

      // 페이지 최상단 근처에서는 항상 표시
      if (currentY <= 24) {
        setNavHidden(false);
        lastScrollYRef.current = currentY;
        return;
      }

      // iOS 최하단 탄성 바운스 구간에서는 흔들림 방지
      if (maxScroll > 0 && currentY >= maxScroll - 8) {
        lastScrollYRef.current = currentY;
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (delta > 8 && currentY > 64) {
        setNavHidden(true);
        lastScrollYRef.current = currentY;
      } else if (delta < -6) {
        setNavHidden(false);
        lastScrollYRef.current = currentY;
      }
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [profileEditOpen, settingsOpen, gameOpen, quizOpen]);

  // 탭 전환 시 하단 메뉴 항상 표시
  useEffect(() => {
    setNavHidden(false);
    lastScrollYRef.current = typeof window !== "undefined" ? window.scrollY : 0;
  }, [activeTab]);

  const applyAppUpdate = useCallback(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.update())
        .catch(() => {})
        .finally(() => {
          window.location.reload();
        });
    } else {
      window.location.reload();
    }
  }, []);

  // 저장된 기기별 글씨 크기 즉시 적용
  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = localStorage.getItem("happy_home_font_scale");
    if (saved === "sm" || saved === "md" || saved === "lg" || saved === "xl") {
      document.documentElement.dataset.fontScale = saved;
    }
  }, []);

  // 백그라운드에서 돌아올 때 & 주기적으로 새 배포 버전 감지
  useEffect(() => {
    if (typeof window === "undefined") return;

    const checkVersion = async (autoReloadIfSafe: boolean) => {
      try {
        if ("serviceWorker" in navigator) {
          navigator.serviceWorker
            .getRegistration()
            .then((reg) => reg?.update())
            .catch(() => {});
        }

        const res = await fetch(`/api/version?t=${Date.now()}`, { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { buildId?: string };
        const latestBuildId = data.buildId;
        if (!latestBuildId || latestBuildId === "local") return;

        if (!initialBuildIdRef.current) {
          initialBuildIdRef.current = latestBuildId;
          return;
        }

        if (latestBuildId !== initialBuildIdRef.current) {
          const reloadedKey = `happy_home_reloaded_${latestBuildId}`;
          const activeTag = document.activeElement?.tagName;
          const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA";
          const isModalOpen = anyModalOpenRef.current;

          const isRecentDeepLink = Date.now() - lastDeepLinkAtRef.current < 10000;
          const hasUrlDeepLink = Boolean(
            new URLSearchParams(window.location.search).get("tab")
          );
          let hasPendingNav = false;
          if ("caches" in window) {
            try {
              const navCache = await caches.open("happy-home-nav-v1");
              const pendingNavUrl = new URL("/__pending_nav__", window.location.origin).href;
              const hit =
                (await navCache.match(pendingNavUrl)) ||
                (await navCache.match("/__pending_nav__"));
              hasPendingNav = Boolean(hit);
            } catch {
              hasPendingNav = false;
            }
          }
          if (!hasPendingNav && typeof indexedDB !== "undefined") {
            try {
              hasPendingNav = await new Promise<boolean>((resolve) => {
                const req = indexedDB.open("happy-home-nav-db", 1);
                req.onupgradeneeded = () => {
                  const db = req.result;
                  if (!db.objectStoreNames.contains("nav")) {
                    db.createObjectStore("nav");
                  }
                };
                req.onerror = () => resolve(false);
                req.onsuccess = () => {
                  try {
                    const db = req.result;
                    const tx = db.transaction("nav", "readonly");
                    const getReq = tx.objectStore("nav").get("pending");
                    getReq.onsuccess = () => {
                      const val = getReq.result as PendingNavPayload | undefined;
                      resolve(Boolean(val && (!val.ts || Date.now() - val.ts < 90000)));
                    };
                    getReq.onerror = () => resolve(false);
                    tx.oncomplete = () => db.close();
                  } catch {
                    resolve(false);
                  }
                };
              });
            } catch {
              hasPendingNav = false;
            }
          }

          if (
            autoReloadIfSafe &&
            !isTyping &&
            !isModalOpen &&
            !isRecentDeepLink &&
            !hasUrlDeepLink &&
            !hasPendingNav &&
            !sessionStorage.getItem(reloadedKey)
          ) {
            sessionStorage.setItem(reloadedKey, "1");
            // 리로드 후에도 항상 최신 보고 있던 탭 유지 (stale closure 방지)
            sessionStorage.setItem(
              "happy_home_restore_nav",
              JSON.stringify({
                tab: activeTabRef.current,
                section: pendingSectionRef.current || "",
                ts: Date.now(),
              })
            );
            window.location.reload();
          } else {
            setUpdateAvailable(true);
          }
        }
      } catch {
        // 오프라인 등 일시적 실패 무시
      }
    };

    void checkVersion(false);

    let wakeCheckTimer: number | null = null;
    const scheduleWakeVersionCheck = () => {
      if (wakeCheckTimer !== null) {
        window.clearTimeout(wakeCheckTimer);
      }
      // 알림 클릭 직후 딥링크 처리(Cache/postMessage/URL)가 먼저 끝나도록 2.5초 유예
      wakeCheckTimer = window.setTimeout(() => {
        wakeCheckTimer = null;
        if (document.visibilityState === "visible") {
          void checkVersion(true);
        }
      }, 2500);
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        scheduleWakeVersionCheck();
      }
    };
    const onFocus = () => {
      scheduleWakeVersionCheck();
    };
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void checkVersion(false);
      }
    }, 5 * 60 * 1000);

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);

    return () => {
      if (wakeCheckTimer !== null) {
        window.clearTimeout(wakeCheckTimer);
      }
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const navigateToTarget = useCallback(
    (
      tab: AppTab,
      section?: string | null,
      modal?: string | null,
      navTs?: number,
      partner?: string | null
    ) => {
      if (navTs && navTs <= lastHandledNavTsRef.current) {
        return;
      }
      if (navTs) {
        lastHandledNavTsRef.current = navTs;
      }
      lastDeepLinkAtRef.current = Date.now();
      activeTabRef.current = tab;
      pendingSectionRef.current = section || null;

      if (
        tab === "mailbox" &&
        (partner === "all" ||
          partner === "dad" ||
          partner === "mom" ||
          partner === "son" ||
          partner === "daughter")
      ) {
        setRequestedMailboxFilter({ target: partner, ts: navTs || Date.now() });
      }

      setActiveTab(tab);
      setPendingSection(section || null);
      setNavHidden(false);
      setProfileEditOpen(false);
      setSettingsOpen(false);
      setGameOpen(false);

      if (modal === "quiz-kids") {
        setQuizInitialParentTab("kids");
        setQuizOpen(true);
      } else {
        setQuizOpen(false);
      }

      void refreshData();
      if (!section) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    },
    [refreshData]
  );

  // 앱이 준비되고 해당 탭이 실제로 렌더링된 뒤 목표 섹션(쿠폰북 / D-Day / 마음)으로 정확히 스크롤
  // (우체통 채팅방은 MailboxTab이 최신 메시지 하단으로 자동 스크롤하므로 상단 스크롤 건너뜀)
  useEffect(() => {
    if (!ready || !currentMember || !pendingSection) return;
    if (activeTab === "mailbox" && pendingSection === "postcards") {
      setPendingSection(null);
      return;
    }
    const scrollToEl = () => {
      const el = document.getElementById(`section-${pendingSection}`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    const t1 = window.setTimeout(scrollToEl, 220);
    const t2 = window.setTimeout(() => {
      scrollToEl();
      setPendingSection(null);
    }, 650);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [ready, currentMember, activeTab, pendingSection]);

  // 알림 클릭으로 앱을 열었을 때 (URL 쿼리 + IndexedDB + Cache API + SW postMessage + BroadcastChannel 5중 보장)
  useEffect(() => {
    if (typeof window === "undefined") return;

    const pendingNavUrl = new URL("/__pending_nav__", window.location.origin).href;

    const clearAllPendingStores = () => {
      clearPendingNavIdb();
      if ("caches" in window) {
        caches
          .open("happy-home-nav-v1")
          .then((c) => {
            void c.delete(pendingNavUrl);
            void c.delete("/__pending_nav__");
          })
          .catch(() => {});
      }
      if ("serviceWorker" in navigator) {
        try {
          navigator.serviceWorker.controller?.postMessage({ type: "CLEAR_PENDING_NAV" });
        } catch {}
      }
    };

    const requestPendingNavFromSw = () => {
      if (!("serviceWorker" in navigator)) return;
      try {
        if (navigator.serviceWorker.controller) {
          navigator.serviceWorker.controller.postMessage({ type: "CONSUME_PENDING_NAV" });
        } else {
          navigator.serviceWorker
            .getRegistration()
            .then((reg) => {
              reg?.active?.postMessage({ type: "CONSUME_PENDING_NAV" });
            })
            .catch(() => {});
        }
      } catch {}
    };

    const applyNavPayload = (data: PendingNavPayload) => {
      if (data.ts && Date.now() - data.ts > 90000) return false;
      const tab = parseTabParam(data.tab || null);
      if (!tab) return false;
      navigateToTarget(
        tab,
        data.section || null,
        data.modal || null,
        data.ts,
        data.partner || null
      );
      return true;
    };

    const applyTabFromUrl = () => {
      const params = new URLSearchParams(window.location.search);
      const tab = parseTabParam(params.get("tab"));
      const section = params.get("section");
      const modal = params.get("modal");
      const partner = params.get("partner");
      if (tab) {
        const navNow = Date.now();
        clearAllPendingStores();
        navigateToTarget(tab, section, modal, navNow, partner);
        window.history.replaceState({}, "", "/");
      }
    };

    const applyRestoreFromSession = () => {
      try {
        const raw = sessionStorage.getItem("happy_home_restore_nav");
        if (!raw) return;
        sessionStorage.removeItem("happy_home_restore_nav");
        const parsed = JSON.parse(raw) as { tab?: string; section?: string; ts?: number };
        if (parsed.ts && Date.now() - parsed.ts < 15000) {
          applyNavPayload(parsed);
        }
      } catch {
        // ignore
      }
    };

    const consumePendingNavFromStores = async () => {
      // 1순위: iOS SW ↔ 앱 간 가장 안정적인 IndexedDB 확인
      const idbData = await readAndClearPendingNavIdb();
      if (idbData) {
        clearAllPendingStores();
        applyNavPayload(idbData);
        return;
      }

      // 2순위: Cache API 확인
      if (!("caches" in window)) return;
      try {
        const navCache = await caches.open("happy-home-nav-v1");
        const res =
          (await navCache.match(pendingNavUrl)) || (await navCache.match("/__pending_nav__"));
        if (!res) return;
        const data = (await res.json()) as PendingNavPayload;
        await navCache.delete(pendingNavUrl).catch(() => {});
        await navCache.delete("/__pending_nav__").catch(() => {});
        applyNavPayload(data);
      } catch {
        // ignore cache error
      }
    };

    // iOS에서 SW 기록과 포그라운드 복귀 타이밍 경쟁 방지를 위해 다중 체크 (ts로 중복 실행 차단)
    let pendingCheckTimers: number[] = [];
    const clearPendingCheckTimers = () => {
      for (const id of pendingCheckTimers) {
        window.clearTimeout(id);
      }
      pendingCheckTimers = [];
    };
    const schedulePendingChecks = () => {
      clearPendingCheckTimers();
      requestPendingNavFromSw();
      void consumePendingNavFromStores();
      pendingCheckTimers = [250, 600, 1200, 2000].map((delay) =>
        window.setTimeout(() => {
          requestPendingNavFromSw();
          void consumePendingNavFromStores();
        }, delay)
      );
    };

    applyRestoreFromSession();
    applyTabFromUrl();
    schedulePendingChecks();

    const handleNavMessage = (payload: PendingNavPayload) => {
      if (payload?.type === "NAVIGATE_TAB") {
        clearAllPendingStores();
        applyNavPayload(payload);
      }
    };

    const handleSwMessage = (event: MessageEvent) => {
      handleNavMessage(event.data);
    };

    let bc: BroadcastChannel | null = null;
    try {
      if (typeof BroadcastChannel !== "undefined") {
        bc = new BroadcastChannel("happy-home-nav");
        bc.onmessage = (event: MessageEvent) => {
          handleNavMessage(event.data);
        };
      }
    } catch {
      bc = null;
    }

    const handleVisibleCheckNav = () => {
      if (document.visibilityState === "visible") {
        applyTabFromUrl();
        schedulePendingChecks();
      }
    };

    const handlePageShow = () => {
      applyTabFromUrl();
      schedulePendingChecks();
    };

    const consumePendingNavFromCacheOnly = async () => {
      if (!("caches" in window)) return;
      try {
        const navCache = await caches.open("happy-home-nav-v1");
        const res =
          (await navCache.match(pendingNavUrl)) || (await navCache.match("/__pending_nav__"));
        if (!res) return;
        const data = (await res.json()) as PendingNavPayload;
        clearAllPendingStores();
        applyNavPayload(data);
      } catch {
        // ignore cache error
      }
    };

    // iOS에서 알림 배너/알림센터 탭 시 visibilitychange·focus·postMessage가 모두 누락되는 경우 대비:
    // 앱이 화면에 열려 있을 때만(백그라운드/종료 시 완전 정지) 1.5초 간격으로 초경량 Cache 1줄만 확인
    const pollPendingTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        requestPendingNavFromSw();
        void consumePendingNavFromCacheOnly();
      }
    }, 1500);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.addEventListener("message", handleSwMessage);
    }
    window.addEventListener("popstate", applyTabFromUrl);
    document.addEventListener("visibilitychange", handleVisibleCheckNav);
    window.addEventListener("focus", handleVisibleCheckNav);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      clearPendingCheckTimers();
      window.clearInterval(pollPendingTimer);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      }
      if (bc) {
        try {
          bc.close();
        } catch {}
      }
      window.removeEventListener("popstate", applyTabFromUrl);
      document.removeEventListener("visibilitychange", handleVisibleCheckNav);
      window.removeEventListener("focus", handleVisibleCheckNav);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [navigateToTarget]);

  // 앱 초기 로딩(ready)이 끝난 직후에도 IndexedDB 대기 목적지가 있으면 한 번 더 확실히 적용
  useEffect(() => {
    if (!ready || !currentMember) return;
    let alive = true;
    void readAndClearPendingNavIdb().then((data) => {
      if (!alive || !data) return;
      if (data.ts && Date.now() - data.ts > 90000) return;
      const tab = parseTabParam(data.tab || null);
      if (tab) {
        navigateToTarget(
          tab,
          data.section || null,
          data.modal || null,
          data.ts,
          data.partner || null
        );
      }
    });
    return () => {
      alive = false;
    };
  }, [ready, currentMember, navigateToTarget]);

  if (!ready) {
    return (
      <div className="min-h-dvh diary-paper-bg flex items-center justify-center">
        <div className="text-center space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="행복한 우리집" className="w-16 h-16 mx-auto animate-float-slow" />
          <p className="font-hand text-xl text-[#7C6A58]">행복한 우리집 문 여는 중...</p>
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
        {/* 상단 헤더 (스크롤해도 항상 최상단 고정) */}
        <header className="fixed top-0 left-0 right-0 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-md bg-[#FAF6F0]/94 backdrop-blur-md border-b border-dashed border-[#E4D7C5] px-3.5 sm:px-4 pb-2.5 header-safe flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveTab("home");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className="flex items-center gap-1.5 sm:gap-2 min-w-0 shrink"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/icon.svg" alt="행복한 우리집" className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl shadow-xs shrink-0" />
              <span className="font-hand text-[19px] sm:text-2xl font-bold text-[#4A3B2C] leading-none pt-0.5 whitespace-nowrap truncate">
                행복한 우리집
              </span>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setProfileEditOpen(true)}
                className="flex items-center gap-1 pl-1 pr-2 py-0.5 sm:py-1 rounded-full bg-[#FFFDF9] border border-[#E5D9C8] shadow-xs active:scale-95 shrink-0"
                title="내 프로필 및 상태 수정"
              >
                <AnimalAvatar
                  animalType={currentMember.animalType}
                  avatarUrl={currentMember.avatarUrl}
                  size={24}
                />
                <span className="text-[11px] sm:text-xs font-bold text-[#4A3B2C] max-w-[44px] truncate">
                  {currentMember.name}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setQuizOpen(true)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FFFDF9] border border-[#E5D9C8] flex items-center justify-center text-[#5B8C64] active:scale-95 shrink-0"
                aria-label="수능 퀴즈"
                title="수능 퀴즈"
              >
                <GraduationCap className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setGameOpen(true)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FFFDF9] border border-[#E5D9C8] flex items-center justify-center text-[#D97B66] active:scale-95 shrink-0"
                aria-label="블록블라스트 게임"
                title="블록블라스트 게임"
              >
                <Gamepad2 className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[#FFFDF9] border border-[#E5D9C8] flex items-center justify-center text-[#7C6A58] active:scale-95 shrink-0"
                aria-label="설정"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        {/* 메인 콘텐츠 (고정 헤더 높이만큼 안전 여백 확보) */}
        <div className="main-header-offset flex-1 flex flex-col">
          {/* 새 버전 업데이트 안내 배너 (입력 중이거나 모달이 열려 있을 때 안전하게 표시) */}
          {updateAvailable && (
            <div className="mx-4 mt-2 px-3.5 py-2.5 rounded-2xl bg-[#FDF1EE] border border-[#F0CFC7] flex items-center justify-between gap-2 shadow-xs animate-pop-in">
              <span className="text-xs font-bold text-[#7A3F32]">
                ✨ 새로운 버전이 준비됐어요!
              </span>
              <button
                type="button"
                onClick={applyAppUpdate}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#D96B59] text-white text-[11px] font-bold shrink-0 active:scale-95"
              >
                <RefreshCw className="w-3 h-3" />
                새 버전 적용하기
              </button>
            </div>
          )}

          <main className="flex-1 px-4 pt-3 pb-safe">
            {activeTab === "home" && (
              <HomeTab onOpenProfileEdit={() => setProfileEditOpen(true)} />
            )}
            {activeTab === "mailbox" && (
              <MailboxTab
                requestedFilter={requestedMailboxFilter}
                onConsumeRequestedFilter={() => setRequestedMailboxFilter(null)}
              />
            )}
            {activeTab === "weekend" && <WeekendTab />}
            {activeTab === "album" && <AlbumTab />}
            {activeTab === "lounge" && <LoungeTab />}
          </main>
        </div>

        {/* 하단 5탭 네비게이션 (스크롤 내리면 아래로 숨김, 올리면 스르륵 표시) */}
        <nav
          aria-hidden={navHidden}
          className={`fixed bottom-0 left-0 right-0 z-30 flex justify-center pointer-events-none transition-transform duration-300 ease-out will-change-transform ${
            navHidden ? "translate-y-[115%]" : "translate-y-0"
          }`}
        >
          <div
            className={`${
              navHidden ? "pointer-events-none" : "pointer-events-auto"
            } w-full max-w-md bg-[#FFFDF9]/96 backdrop-blur-md border-t border-[#E6D9C5] nav-safe shadow-[0_-4px_16px_rgba(74,59,44,0.06)]`}
          >
            <div className="grid grid-cols-5 px-1.5 pt-1.5 pb-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveTab(id);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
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
          <div
            className={`fixed left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-full bg-[#4A3B2C] text-[#FFFDF9] text-xs font-bold shadow-lg animate-pop-in whitespace-nowrap transition-[bottom] duration-300 ${
              navHidden ? "bottom-8" : "bottom-24"
            }`}
          >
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
        {gameOpen && <BlockBlastModal onClose={() => setGameOpen(false)} />}
        {quizOpen && (
          <SuneungQuizModal
            initialParentTab={quizInitialParentTab}
            onClose={() => {
              setQuizOpen(false);
              setQuizInitialParentTab("english");
            }}
          />
        )}
      </div>
    </div>
  );
}
