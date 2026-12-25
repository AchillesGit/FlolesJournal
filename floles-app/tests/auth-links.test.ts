import { it, expect } from 'vitest';
import { isInvitationLink } from '../src/auth-links';
it('recognizes an invitation token fragment while rejecting routes and incomplete/error links', () => {
  expect(
    isInvitationLink(
      '#access_token=test-only&refresh_token=test-only&type=invite',
    ),
  ).toBe(true);
  for (const hash of [
    '#/journal',
    '#type=invite',
    '#type=invite&access_token=test-only',
    '#type=recovery&access_token=test-only&refresh_token=test-only',
    '#type=invite&access_token=test-only&refresh_token=test-only&error=expired',
  ])
    expect(isInvitationLink(hash)).toBe(false);
});
