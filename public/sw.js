const CACHE_NAME = "happy-our-home-v8";
const NAV_CACHE_NAME = "happy-home-nav-v1";
const SHELL_URLS = ["/", "/manifest.json", "/icon.svg", "/icon-192.png", "/apple-touch-icon.png"];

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

  event.waitUntil(
    (async () => {
      // 1) Cache API에 절대 URL 키로 목적지 저장 (iOS PWA 백그라운드 복귀 시 가장 확실한 전달 채널)
      try {
        const navCache = await caches.open(NAV_CACHE_NAME);
        await navCache.put(
          pendingNavUrl,
          new Response(JSON.stringify(navPayload), {
            headers: { "Content-Type": "application/json" },
          })
        );
      } catch {}

      // 2) BroadcastChannel로 즉시 브로드캐스트 (지원 브라우저/iOS 15.4+)
      try {
        if (typeof BroadcastChannel !== "undefined") {
          const bc = new BroadcastChannel("happy-home-nav");
          bc.postMessage(navPayload);
          bc.close();
        }
      } catch {}

      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      const sameOriginClient =
        clients.find((c) => c.url && c.url.startsWith(self.location.origin)) || clients[0];

      if (sameOriginClient) {
        let focusOk = false;
        try {
          if ("focus" in sameOriginClient) {
            await sameOriginClient.focus();
            focusOk = true;
          }
        } catch {}

        // 3) iOS WebKit 백그라운드 깨어남 지연 대비 다중 postMessage 전송
        try {
          sameOriginClient.postMessage(navPayload);
        } catch {}

        // 포커스에 실패했거나 창이 응답하지 못할 때는 URL 직접 이동으로 안전망 확보
        if (!focusOk && "navigate" in sameOriginClient) {
          try {
            await sameOriginClient.navigate(parsedUrl.href);
            return;
          } catch {}
        }

        for (const delay of [300, 800, 1500]) {
          await new Promise((r) => setTimeout(r, delay));
          try {
            sameOriginClient.postMessage(navPayload);
          } catch {}
        }
        return;
      }

      // 열려있는 창이 없을 때는 쿼리가 포함된 URL로 새 창 열기
      if (self.clients.openWindow) {
        await self.clients.openWindow(parsedUrl.href);
      }
    })()
  );
});
