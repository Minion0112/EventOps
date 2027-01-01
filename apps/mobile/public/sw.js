// Runs in the background, so alerts arrive when EventOps is closed.
// See lib/notifications.web.ts.

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

self.addEventListener("push", (event) => {
  const { id, title, body, data } = event.data.json();

  event.waitUntil(
    self.registration.showNotification(title, {
      body,
      icon: "/icon.png",
      // The same alert delivered twice shows once.
      tag: id,
      data: { id, data },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(open(event.notification.data));
});

/** Leave the tapped alert for the page to open, and bring the page forward. */
async function open(alert) {
  const cache = await caches.open("tapped-alert");
  await cache.put(
    "/tapped",
    new Response(JSON.stringify({ ...alert, at: Date.now() })),
  );

  const pages = await self.clients.matchAll({
    type: "window",
    includeUncontrolled: true,
  });
  pages.forEach((page) => page.postMessage("tapped"));

  if (pages.length > 0) await pages[0].focus();
  else await self.clients.openWindow("/");
}
