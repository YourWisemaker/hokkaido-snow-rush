import { onPlayerTwo } from './server';

/** A message from the system while the game is in a hidden tab. Through a worker, because Android allows it no other way. */
const can = !onPlayerTwo && 'Notification' in window && 'serviceWorker' in navigator;
export const mayAsk = (): boolean => can && Notification.permission === 'default';
export async function askNotify(): Promise<void> { if (can) await Notification.requestPermission(); }

export async function notify(title: string, body: string): Promise<void> {
  if (!can || !document.hidden || Notification.permission !== 'granted') return;
  try {
    await navigator.serviceWorker.register('sw.js');
    await (await navigator.serviceWorker.ready).showNotification(title, { body, tag: 'invite', icon: 'icon-192.png' });
  } catch (e) { console.warn('notification', e); }
}
