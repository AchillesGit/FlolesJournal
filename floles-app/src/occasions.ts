import type { Occasion } from './dog-icon';

// Kept on this device so the right icon is known before the sign-in check and
// the database answer. Removed when signing out.
const KEY = 'die-floles-occasions-v1';
export function cachedOccasions(): Occasion[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch { return []; }
}
export function cacheOccasions(occasions: Occasion[]) {
  try {
    if (occasions.length) localStorage.setItem(KEY, JSON.stringify(occasions));
    else localStorage.removeItem(KEY);
  } catch { /* Private browsing: the icon then follows after loading. */ }
}
