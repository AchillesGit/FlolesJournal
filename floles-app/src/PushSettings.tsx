import { useEffect, useState } from 'react';
import { disablePush, enablePush, pushEnabled, pushSupport } from './push';

export function PushSettings({ userId }: { userId: string }) {
  const [enabled, setEnabled] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const unsupported = pushSupport();
  useEffect(() => {
    let active = true;
    void pushEnabled(userId).then(value => { if (active) setEnabled(value); })
      .catch(() => { if (active) setError('Status konnte nicht geladen werden. Bitte erneut versuchen.'); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [userId]);
  return <details className="push-settings">
    <summary>Mitteilungen</summary>
    <p>Erfahre, wenn der andere etwas im Journal oder Rezeptbuch erstellt oder bearbeitet.
      Nach 7 Tagen ohne neuen Journal-Eintrag erinnern wir euch beide, danach alle 4 Tage.</p>
    <p>Mitteilungen enthalten den Namen und den Titel des Eintrags oder Rezepts und können
      auf dem Sperrbildschirm erscheinen. Die Zustellung erfolgt verschlüsselt über den Push-Dienst deines Geräts.</p>
    {unsupported ? <p>{unsupported}</p> : <>
      <p>{enabled ? 'Mitteilungen sind auf diesem Gerät aktiviert.' : 'Mitteilungen sind auf diesem Gerät deaktiviert.'}</p>
      <button type="button" disabled={busy} onClick={() => {
        setBusy(true); setError('');
        void (enabled ? disablePush(userId) : enablePush(userId))
          .then(() => setEnabled(!enabled))
          .catch(e => setError(e instanceof Error ? e.message : 'Bitte erneut versuchen.'))
          .finally(() => setBusy(false));
      }}>{busy ? 'Ein kleiner Moment …' : enabled ? 'Mitteilungen deaktivieren' : 'Mitteilungen aktivieren'}</button>
    </>}
    {error && <p role="alert">{error}</p>}
  </details>;
}
