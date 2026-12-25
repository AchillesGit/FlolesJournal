export function isInvitationLink(hash: string): boolean {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  return (
    params.get('type') === 'invite' &&
    !!params.get('access_token') &&
    !!params.get('refresh_token') &&
    !params.has('error')
  );
}
