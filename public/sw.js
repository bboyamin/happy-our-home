const CACHE_NAME = "happy-our-home-v6";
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

  const navPayload = {
    tab: targetTab,
    section: targetSection,
    ts: Date.now(),
  };

  event.waitUntil(
    (async () => {
      // iOS PWA 백그라운드 복귀 시 postMessage/navigate 유실 대비: Cache에 목적지 임시 저장
      try {
        const navCache = await caches.open(NAV_CACHE_NAME);
        await navCache.put(
          "/__pending_nav__",
          new Response(JSON.stringify(navPayload), {
            headers: { "Content-Type": "application/json" },
          })
        );
      } catch {}

      const clients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of clients) {
        if ("focus" in client) {
          await client.focus();
          const msg = {
            type: "NAVIGATE_TAB",
            tab: targetTab,
            section: targetSection,
            url: parsedUrl.href,
          };
          try {
            client.postMessage(msg);
          } catch {}
          // iOS 백그라운드에서 막 깨어난 직후 메시지 유실 방지용 재전송
          await new Promise((r) => setTimeout(r, 350));
          try {
            client.postMessage(msg);
          } catch {}
          return;
        }
      }

      if (self.clients.openWindow) {
        await self.clients.openWindow(parsedUrl.href);
      }
    })()
  );
});
