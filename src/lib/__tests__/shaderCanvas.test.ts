import { describe, expect, it } from 'vitest';
import { ease, hexToRgb } from '@/lib/shaderCanvas';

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

describe('ease', () => {
  it('moves by exactly `rate` over one 60 Hz frame', () => {
    expect(ease(0, 10, 0.1, 1000 / 60)).toBeCloseTo(1, 3);
  });

  it('covers the same distance at 30 Hz as two 60 Hz frames', () => {
    const twoFrames = ease(ease(0, 10, 0.1, 1000 / 60), 10, 0.1, 1000 / 60);
    expect(ease(0, 10, 0.1, 2000 / 60)).toBeCloseTo(twoFrames, 6);
  });

  it('never overshoots the target', () => {
    expect(ease(0, 10, 0.5, 5000)).toBeLessThanOrEqual(10);
    expect(ease(0, 10, 0.5, 5000)).toBeGreaterThan(9.99);
  });
});
