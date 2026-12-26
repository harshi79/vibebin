import { describe, expect, it } from 'vitest';
import { MIN_QUALITY_SCALE, nextQualityScale, resolveDeviceTier } from '@/lib/deviceTier';

describe('resolveDeviceTier', () => {
  it('treats capable hardware on a fast link as high', () => {
    expect(resolveDeviceTier({ cores: 8, memoryGb: 8, effectiveType: '4g' })).toBe('high');
  });

  it('defaults to high when the browser exposes no hints', () => {
    expect(resolveDeviceTier({})).toBe('high');
  });

  it('drops to low for data saver or reduced-data preference', () => {
    expect(resolveDeviceTier({ cores: 16, saveData: true })).toBe('low');
    expect(resolveDeviceTier({ cores: 16, reducedData: true })).toBe('low');
  });

  it('drops to low on slow connections', () => {
    expect(resolveDeviceTier({ cores: 8, effectiveType: '3g' })).toBe('low');
    expect(resolveDeviceTier({ cores: 8, effectiveType: 'slow-2g' })).toBe('low');
  });

  it('drops to low on limited memory or few cores', () => {
    expect(resolveDeviceTier({ cores: 8, memoryGb: 4 })).toBe('low');
    expect(resolveDeviceTier({ cores: 4, memoryGb: 8 })).toBe('low');
  });
});

describe('nextQualityScale', () => {
  it('keeps the scale when frames arrive on time', () => {
    expect(nextQualityScale(17, 1000 / 60, 1)).toBe(1);
    expect(nextQualityScale(40, 1000 / 30, 1)).toBe(1);
  });

  it('steps down when frames lag well behind', () => {
    expect(nextQualityScale(40, 1000 / 60, 1)).toBe(0.75);
  });

  it('never goes below the floor', () => {
    let scale = 1;
    for (let i = 0; i < 10; i++) scale = nextQualityScale(100, 1000 / 60, scale);
    expect(scale).toBe(MIN_QUALITY_SCALE);
  });
});
