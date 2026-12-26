import { describe, expect, it } from 'vitest';
import { hexToRgb } from '@/lib/shaderCanvas';

const FALLBACK: [number, number, number] = [0.1, 0.2, 0.3];

describe('hexToRgb', () => {
  it('parses six-digit hex', () => {
    expect(hexToRgb('#ff8000', FALLBACK)).toEqual([1, 128 / 255, 0]);
  });

  it('parses three-digit hex without hash', () => {
    expect(hexToRgb('0f0', FALLBACK)).toEqual([0, 1, 0]);
  });

  it('falls back on malformed or non-string input', () => {
    expect(hexToRgb('red', FALLBACK)).toBe(FALLBACK);
    expect(hexToRgb('#12345', FALLBACK)).toBe(FALLBACK);
    expect(hexToRgb(null, FALLBACK)).toBe(FALLBACK);
    expect(hexToRgb('#fff); background:url(x)', FALLBACK)).toBe(FALLBACK);
  });
});
