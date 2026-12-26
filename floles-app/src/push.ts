import { supabase } from './api';

export function pushSupport(): string | null {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && !matchMedia('(display-mode: standalone)').matches &&
      !(navigator as Navigator & { standalone?: boolean }).standalone)
    return 'Auf dem iPhone: In Safari „Teilen → Zum Home-Bildschirm“ wählen und Die Floles von dort öffnen (iOS 16.4 oder neuer).';
  if (!isSecureContext || !('serviceWorker' in navigator) ||
      !('PushManager' in window) || !('Notification' in window))
    return 'Dieser Browser unterstützt keine Push-Mitteilungen. Bitte einen aktuellen Browser verwenden.';
  return null;
}

async function registration() {
  return navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js');
}

export async function pushEnabled(userId: string): Promise<boolean> {
  if (pushSupport() || !supabase) return false;
  const reg = await registration();
  const subscription = await reg.pushManager.getSubscription();
  if (!subscription) return false;
  const { data, error } = await supabase.from('floles_push_subscriptions')
    .select('id').eq('user_id', userId).eq('endpoint', subscription.endpoint).maybeSingle();
  if (error) throw error;
  return !!data;
}

export async function enablePush(userId: string) {
  const unsupported = pushSupport();
  if (unsupported) throw Error(unsupported);
  // Called directly from a tap: iOS requires the permission prompt in a user gesture.
  const permission = await Notification.requestPermission();
  if (permission !== 'granted')
    throw Error('Mitteilungen sind nicht erlaubt. Du kannst sie in den iPhone-Einstellungen für Die Floles erlauben.');
  if (!supabase) throw Error('Bitte anmelden.');
  const { data, error } = await supabase.functions.invoke('floles-push', { body: { action: 'public-key' } });
  if (error) throw Error('Mitteilungen konnten nicht eingerichtet werden. Bitte erneut versuchen.');
  if (!data?.publicKey) throw Error('Push-Mitteilungen sind noch nicht eingerichtet.');
  const raw = atob(data.publicKey.replace(/-/g, '+').replace(/_/g, '/'));
  const key = Uint8Array.from(raw, c => c.charCodeAt(0));
  await registration();
  const reg = await navigator.serviceWorker.ready;
  const subscription = await reg.pushManager.getSubscription() ||
    await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const json = subscription.toJSON();
  const { error: saveError } = await supabase.from('floles_push_subscriptions').upsert({
    user_id: userId, endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh, auth: json.keys?.auth,
  }, { onConflict: 'endpoint' });
  if (saveError) {
    await subscription.unsubscribe();
    throw Error('Mitteilungen konnten nicht gespeichert werden. Bitte erneut versuchen.');
  }
}

export async function disablePush(userId: string) {
  if (!('serviceWorker' in navigator) || !supabase) return;
  const reg = await navigator.serviceWorker.getRegistration(import.meta.env.BASE_URL);
  const subscription = await reg?.pushManager?.getSubscription();
  if (!subscription) return;
  const { error } = await supabase.from('floles_push_subscriptions').delete()
    .eq('user_id', userId).eq('endpoint', subscription.endpoint);
  if (error) throw Error('Mitteilungen konnten nicht deaktiviert werden. Bitte erneut versuchen.');
  await subscription.unsubscribe();
}
