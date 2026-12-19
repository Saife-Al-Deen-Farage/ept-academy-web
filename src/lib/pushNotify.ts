export async function showSystemNotification(title: string, body: string, tag: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return
  if (Notification.permission !== 'granted') return
  const options: NotificationOptions = {
    body,
    icon: '/brand/icon-192.png',
    badge: '/brand/icon-192.png',
    tag,
  }
  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.ready
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, options)
        return
      }
    }
  } catch {
    // fallback to window Notification
  }
  try {
    new Notification(title, options)
  } catch {
    // ignore in unsupported contexts
  }
}
