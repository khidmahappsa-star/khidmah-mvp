self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("push", (event) => {
  let data = {};

  if (event.data) {
    try {
      data = event.data.json() || {};
    } catch {
      data = { body: event.data.text() };
    }
  }

  const title = data.title || "خِدمة";

  const options = {
    icon: "/icons/icon-192.png",
    body: data.body || data.message || "لديك إشعار جديد",
    dir: "rtl",
    lang: "ar",
    data: {
      url: "/",
    },
  };

  event.waitUntil(
    self.registration.showNotification(title, options)
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of windows) {
        if (
          new URL(client.url).origin === self.location.origin
          && "focus" in client
        ) {
          return client.focus();
        }
      }

      return self.clients.openWindow("/");
    })()
  );
});