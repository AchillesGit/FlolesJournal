import { useState, type FormEvent } from 'react';
import { LogOut, KeyRound, UserRound, Smartphone } from 'lucide-react';
import { supabase } from './api';
import { PushSettings } from './PushSettings';
import { DogIcon, type Occasion } from './dog-icon';

export function Settings({ userId, name, email, demo, logout, occasions }: {
  userId: string | null; name: string; email: string; demo: boolean; logout: () => Promise<void>; occasions: Occasion[];
}) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function changePassword(event: FormEvent) {
    event.preventDefault(); setError(''); setNotice('');
    if (password.length < 8) { setError('Bitte mindestens 8 Zeichen verwenden.'); return; }
    if (password !== confirmation) { setError('Die Passwörter stimmen nicht überein.'); return; }
    setBusy(true);
    try {
      const { error } = await supabase!.auth.updateUser({ password });
      if (error) throw error;
      setPassword(''); setConfirmation(''); setPasswordOpen(false); setNotice('Dein Passwort wurde geändert.');
    } catch (e) { setError(e instanceof Error ? e.message : 'Bitte erneut versuchen.'); }
    finally { setBusy(false); }
  }
  return <div className="settings-page">
    <p className="eyebrow">EUER GEMEINSAMER ORT</p><h1>Einstellungen</h1>
    <p className="settings-lead">Alles, damit sich Die Floles nach euch anfühlt.</p>
    <section className="settings-card" aria-labelledby="account-heading">
      <h2 id="account-heading"><UserRound size={20} /> Dein Konto</h2>
      <dl><dt>Name</dt><dd>{demo ? 'Demo' : name || 'Floles-Mitglied'}</dd>
        <dt>E-Mail</dt><dd>{demo ? 'Keine Anmeldung im Demo-Modus' : email}</dd></dl>
      {!demo && <button onClick={() => setPasswordOpen(!passwordOpen)} aria-expanded={passwordOpen}>
        <KeyRound size={16} /> Passwort ändern</button>}
      {passwordOpen && <form onSubmit={changePassword}>
        <label>Neues Passwort<input type="password" autoComplete="new-password" minLength={8} required
          value={password} onChange={e => setPassword(e.target.value)} /></label>
        <label>Passwort wiederholen<input type="password" autoComplete="new-password" minLength={8} required
          value={confirmation} onChange={e => setConfirmation(e.target.value)} /></label>
        <button className="primary" disabled={busy}>Passwort speichern</button>
      </form>}
    </section>
    {!demo && userId && <PushSettings userId={userId} />}
    <section className="settings-card">
      <h2><Smartphone size={20} /> Auf deinem iPhone</h2>
      <p>Öffne Die Floles in Safari und wähle <strong>Teilen → Zum Home-Bildschirm</strong>.
        Starte die App danach über ihr Symbol. Mitteilungen benötigen iOS 16.4 oder neuer.</p>
      <p className="muted">Bei einer bereits installierten App übernimmt iOS einen neuen Namen und ein neues Symbol
        eventuell erst nach erneutem Hinzufügen zum Home-Bildschirm. Eure Inhalte bleiben im Konto erhalten.</p>
    </section>
    <section className="settings-card settings-about"><DogIcon size={56} occasions={occasions} />
      <div><h2>Die Floles</h2><p>Eure Erinnerungen. Eure Lieblingsrezepte. Euer Ort.</p></div></section>
    {error && <p className="notice error" role="alert">{error}</p>}
    {notice && <p className="notice" role="status">{notice}</p>}
    <button className="settings-logout" disabled={busy} onClick={() => {
      setBusy(true); setError('');
      void logout().catch(e => setError(e instanceof Error ? e.message : 'Abmelden fehlgeschlagen.'))
        .finally(() => setBusy(false));
    }}><LogOut size={18} /> {demo ? 'Demo verlassen' : 'Abmelden'}</button>
  </div>;
}
