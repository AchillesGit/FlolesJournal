/** This is a key-type check, not JWT signature verification. RLS enforces access. */
export function isPublicKey(key: string): boolean {
  if (key.startsWith('sb_publishable_')) return true;
  if (!key.startsWith('eyJ')) return false;
  try {
    return (
      JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
        .role === 'anon'
    );
  } catch {
    return false;
  }
}
