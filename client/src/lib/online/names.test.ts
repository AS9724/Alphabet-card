import { describe, expect, it } from 'vitest';
import { cleanName, isBlocked, shownName } from './names';

describe('player names', () => {
  it('are short, visible and on one line', () => {
    expect(cleanName('  たまご\n\u200bまつり  ')).toBe('たまごまつり');
    expect(cleanName('ＡＢＣ１２３４５６７')).toBe('ABC12345');
    expect(Array.from(cleanName('🥚🥚🥚🥚🥚🥚🥚🥚🥚🥚'))).toHaveLength(8);
  });
  it('blocks abuse even with spaces in it, and ignores other people\'s bad data', () => {
    expect(isBlocked('し ね')).toBe(true);
    expect(isBlocked('たまご')).toBe(false);
    expect(shownName(42)).toBeNull();
    expect(shownName('\u200b')).toBeNull();
  });
});
