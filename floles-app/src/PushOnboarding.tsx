import { useEffect, useRef, useState } from 'react';
import { Bell } from 'lucide-react';
import { enablePush, pushEnabled, pushSupport } from './push';

export function PushOnboarding({ userId }: { userId: string }) {
  const key = `die-floles-push-intro-v1:${userId}`;
  const dialog = useRef<HTMLDialogElement>(null);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    let seen = false;
    try { seen = !!localStorage.getItem(key); } catch { /* Still usable without local storage. */ }
    if (!seen && !pushSupport() && Notification.permission !== 'denied') {
      void pushEnabled(userId).then(enabled => { if (active && !enabled) setShow(true); })
        .catch(() => { /* Retry from settings if the status service is unavailable. */ });
    }
    return () => { active = false; };
  }, [key, userId]);
  useEffect(() => { if (show) dialog.current?.showModal(); }, [show]);
  function dismiss() {
    try { localStorage.setItem(key, 'seen'); } catch { /* Do not block closing. */ }
    dialog.current?.close(); setShow(false);
  }
  if (!show) return null;
  return <dialog ref={dialog} className="push-intro" aria-labelledby="push-intro-title"
    onCancel={e => { e.preventDefault(); if (!busy) dismiss(); }}>
    <div className="intro-icon"><Bell size={30} /></div>
    <p className="eyebrow">BLEIBT MITEINANDER VERBUNDEN</p>
    <h2 id="push-intro-title">Möchtest du Mitteilungen erhalten?</h2>
    <p>Erfahre, wenn der andere eine Erinnerung oder ein Rezept teilt. Und wenn es im Journal
      still wird, erinnern wir euch nach 7 Tagen und danach alle 4 Tage.</p>
    <p className="muted">Name und Titel können auf dem Sperrbildschirm erscheinen.
      Die Zustellung erfolgt verschlüsselt über den Push-Dienst deines Geräts.</p>
    {error && <p role="alert">{error}</p>}
    <button className="primary" disabled={busy} onClick={() => {
      setBusy(true); setError('');
      // Invoke immediately in the tap handler, before any asynchronous work.
      void enablePush(userId).then(dismiss)
        .catch(e => setError(e instanceof Error ? e.message : 'Bitte erneut versuchen.'))
        .finally(() => setBusy(false));
    }}>{busy ? 'Wird eingerichtet …' : 'Mitteilungen erlauben'}</button>
    <button className="text-btn" disabled={busy} onClick={dismiss}>Später</button>
    <small>Du kannst das jederzeit in den Einstellungen ändern.</small>
  </dialog>;
}
