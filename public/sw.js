const CACHE_NAME = "happy-our-home-v11";
const NAV_CACHE_NAME = "happy-home-nav-v1";
const NAV_IDB_NAME = "happy-home-nav-db";
const NAV_IDB_STORE = "nav";
const SHELL_URLS = ["/", "/manifest.json", "/icon.svg", "/icon-192.png", "/apple-touch-icon.png"];

// SW 메모리에 최근 클릭된 알림 목적지 보관 (iOS IDB/Cache 지연·누락 대비 0ms 즉시 응답)
let lastClickedNav = null;

function savePendingNavIdb(payload) {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === "undefined") {
        resolve(false);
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
          tx.objectStore(NAV_IDB_STORE).put(payload, "pending");
          tx.oncomplete = () => {
            db.close();
            resolve(true);
          };
          tx.onerror = () => {
            db.close();
            resolve(false);
          };
        } catch {
          resolve(false);
        }
      };
      req.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function savePendingNavCache(pendingNavUrl, payload) {
  try {
    const navCache = await caches.open(NAV_CACHE_NAME);
    await navCache.put(
      pendingNavUrl,
      new Response(JSON.stringify(payload), {
        headers: { "Content-Type": "application/json" },
      })
    );
  } catch {}
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_URLS)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== NAV_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith("/api/")) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res && res.status === 200 && res.type === "basic") {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request).then((cached) => cached || caches.match("/")))
  );
});

self.addEventListener("push", (event) => {
  let payload = {
    title: "행복한 우리집 🏡",
    body: "가족에게서 따뜻한 소식이 도착했어요!",
    url: "/",
  };
  try {
    if (event.data) {
      payload = { ...payload, ...event.data.json() };
    }
  } catch {
    if (event.data) {
      payload.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: payload.tag || `happy-home-${Date.now()}`,
      renotify: true,
      data: { url: payload.url || "/" },
    })
  );
});

self.addEventListener("message", (event) => {
  const msg = event.data;
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "CONSUME_PENDING_NAV") {
    if (lastClickedNav && Date.now() - lastClickedNav.ts < 90000) {
      const payload = lastClickedNav;
      lastClickedNav = null;
      try {
        if (event.source && "postMessage" in event.source) {
          event.source.postMessage(payload);
        }
      } catch {}
    }
    return;
  }

  if (msg.type === "CLEAR_PENDING_NAV") {
    lastClickedNav = null;
  }
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  const parsedUrl = new URL(targetUrl, self.location.origin);
  const targetTab = parsedUrl.searchParams.get("tab") || "home";
  const targetSection = parsedUrl.searchParams.get("section") || "";
  const targetModal = parsedUrl.searchParams.get("modal") || "";
  const targetPartner = parsedUrl.searchParams.get("partner") || "";
  const ts = Date.now();

  const navPayload = {
    type: "NAVIGATE_TAB",
    tab: targetTab,
    section: targetSection,
    modal: targetModal,
    partner: targetPartner,
    url: parsedUrl.href,
    ts,
  };

  lastClickedNav = navPayload;
  const pendingNavUrl = new URL("/__pending_nav__", self.location.origin).href;

  // iOS WebKit에서 openWindow의 user gesture를 잃지 않도록
  // IndexedDB·Cache 저장은 기다리지 않고 병렬 실행
  const persistPromise = Promise.allSettled([
    savePendingNavIdb(navPayload),
    savePendingNavCache(pendingNavUrl, navPayload),
  ]);

  try {
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel("happy-home-nav");
      bc.postMessage(navPayload);
      bc.close();
    }
  } catch {}

  const openOrFocusPromise = (async () => {
    const clients = await self.clients.matchAll({
      type: "window",
      includeUncontrolled: true,
    });

    const sameOriginClients = clients.filter(
      (c) => c.url && c.url.startsWith(self.location.origin)
    );
    // 앱이 지금 당장 화면에 켜져 있는(포그라운드) 경우에만 postMessage로 즉시 전환
    const visibleClient = sameOriginClients.find((c) => c.visibilityState === "visible");

    if (visibleClient) {
      try {
        if ("focus" in visibleClient) {
          await visibleClient.focus();
        }
      } catch {}
      try {
        visibleClient.postMessage(navPayload);
      } catch {}
      return;
    }

    // 백그라운드·잠금화면·완전 종료 상태에서는 iOS PWA에서 가장 확실한 openWindow(쿼리 포함 URL) 우선 실행
    if (self.clients.openWindow) {
      try {
        const opened = await self.clients.openWindow(parsedUrl.href);
        if (opened) {
          try {
            opened.postMessage(navPayload);
          } catch {}
          return;
        }
      } catch {}
    }

    // openWindow가 제한된 환경에서만 기존 창 포커스 + 다중 postMessage 폴백
    const fallbackClient = sameOriginClients[0] || clients[0];
    if (fallbackClient) {
      try {
        if ("focus" in fallbackClient) {
          await fallbackClient.focus();
        }
      } catch {}
      for (const delay of [0, 250, 700, 1400]) {
        if (delay > 0) await new Promise((r) => setTimeout(r, delay));
        try {
          fallbackClient.postMessage(navPayload);
        } catch {}
      }
    }
  })();

  event.waitUntil(Promise.allSettled([openOrFocusPromise, persistPromise]));
});
