import { describe, expect, it } from 'vitest';
import { scoreCommand } from '@/components/CommandPalette';

describe('scoreCommand', () => {
  it('ranks direct substring matches above scattered ones', () => {
    expect(scoreCommand('dash', 'My pastes dashboard')).toBeGreaterThan(scoreCommand('dsh', 'My pastes dashboard'));
  });

  it('matches subsequences case-insensitively', () => {
    expect(scoreCommand('PRF', 'my profile')).toBeGreaterThan(0);
  });

  it('rejects non-matches and accepts empty queries', () => {
    expect(scoreCommand('zzz', 'Home')).toBe(-1);
    expect(scoreCommand('', 'Home')).toBe(0);
  });
});
