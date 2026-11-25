const CACHE_NAME = "happy-our-home-v9";
const NAV_CACHE_NAME = "happy-home-nav-v1";
const NAV_IDB_NAME = "happy-home-nav-db";
const NAV_IDB_STORE = "nav";
const SHELL_URLS = ["/", "/manifest.json", "/icon.svg", "/icon-192.png", "/apple-touch-icon.png"];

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

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || "/";
  const parsedUrl = new URL(targetUrl, self.location.origin);
  const targetTab = parsedUrl.searchParams.get("tab") || "home";
  const targetSection = parsedUrl.searchParams.get("section") || "";
  const targetModal = parsedUrl.searchParams.get("modal") || "";
  const ts = Date.now();

  const navPayload = {
    type: "NAVIGATE_TAB",
    tab: targetTab,
    section: targetSection,
    modal: targetModal,
    url: parsedUrl.href,
    ts,
  };

  const pendingNavUrl = new URL("/__pending_nav__", self.location.origin).href;

  // iOS WebKit에서 openWindow/navigate의 user gesture를 잃지 않도록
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

    const sameOriginClient =
      clients.find((c) => c.url && c.url.startsWith(self.location.origin)) || clients[0];

    if (sameOriginClient) {
      // 1) 이미 열려 있는 창에 즉시 메시지 전달
      try {
        sameOriginClient.postMessage(navPayload);
      } catch {}

      // 2) 창을 앞으로 가져오기
      try {
        if ("focus" in sameOriginClient) {
          await sameOriginClient.focus();
        }
      } catch {}

      // 3) 백그라운드에서 깨어날 때 postMessage 유실을 원천 차단하기 위해 URL 직접 이동
      if ("navigate" in sameOriginClient) {
        try {
          await sameOriginClient.navigate(parsedUrl.href);
          return;
        } catch {}
      }

      // navigate 미지원/실패 환경 백업 재전송
      for (const delay of [250, 700, 1400]) {
        await new Promise((r) => setTimeout(r, delay));
        try {
          sameOriginClient.postMessage(navPayload);
        } catch {}
      }
      return;
    }

    // 앱이 완전히 종료되어 열려있는 창이 없을 때: 쿼리 포함 URL로 즉시 열기
    if (self.clients.openWindow) {
      await self.clients.openWindow(parsedUrl.href);
    }
  })();

  event.waitUntil(Promise.allSettled([openOrFocusPromise, persistPromise]));
});
