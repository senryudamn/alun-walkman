import { describe, expect, it } from 'vitest';
import { needsRomanization, romanizeTextLocal } from './romanizer.mjs';

describe('romanizer', () => {
  it('detects CJK/Hangul scripts needing romanization', () => {
    expect(needsRomanization('カナデアイ')).toBe(true);
    expect(needsRomanization('사랑해요')).toBe(true);
    expect(needsRomanization('Mereka tak mampu')).toBe(false);
  });

  it('converts Hiragana, Katakana, and Hangul syllables deterministically offline', () => {
    expect(romanizeTextLocal('カナデアイ')).toBe('kanadeai');
    expect(romanizeTextLocal('あいうえお')).toBe('aiueo');
    expect(romanizeTextLocal('사랑해요')).toBe('saranghaeyo');
  });
});
