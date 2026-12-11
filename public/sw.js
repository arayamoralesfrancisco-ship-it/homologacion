// Service worker de Homologa Prevención: muestra los avisos emergentes (Web Push).
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {}
  event.waitUntil(
    self.registration.showNotification(data.title || "Homologa Prevención", {
      body: data.body || "",
      icon: "/icon-192.png",
      data: { href: data.href || "/avisos" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const href = new URL(event.notification.data?.href || "/", self.location.origin).href;
  event.waitUntil(self.clients.openWindow(href));
});
