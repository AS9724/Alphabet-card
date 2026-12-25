/** The name a player chooses for online play, kept in this browser */
const KEY = 'alphabet-card-name';
export const MAX_NAME = 8;

/** A short list on purpose: it stops the obvious, the rest is removed by hand */
const BLOCKED = /死ね|しね|シネ|殺す|ころす|レイプ|まんこ|マンコ|ちんこ|チンコ|ちんぽ|チンポ|セックス|fuck|nigg|rape/i;

const INVISIBLE = new RegExp('[\\p{C}\\p{Zl}\\p{Zp}]', 'gu');

/** Normal width, no invisible or control characters, one line, at most MAX_NAME letters */
export function cleanName(name: string): string {
  const plain = name.normalize('NFKC').replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
  return Array.from(plain).slice(0, MAX_NAME).join('').trim();
}

export const isBlocked = (name: string): boolean => BLOCKED.test(name.replace(/\s/g, ''));

export function loadName(): string {
  try {
    const name = cleanName(localStorage.getItem(KEY) ?? '');
    return isBlocked(name) ? '' : name;
  } catch {
    return '';
  }
}

export function saveName(name: string): void {
  try {
    localStorage.setItem(KEY, name);
  } catch {
    // Private mode: the name is not remembered
  }
}

/** For names that come from other people: null when there is nothing fit to show */
export function shownName(name: unknown): string | null {
  const clean = typeof name === 'string' ? cleanName(name) : '';
  return clean && !isBlocked(clean) ? clean : null;
}
