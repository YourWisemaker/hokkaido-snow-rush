// Only here to show invitations while the game is in a hidden tab. It keeps no files and handles no requests.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((tabs) => (tabs[0] ? tabs[0].focus() : self.clients.openWindow('./'))));
});
