export type DeviceTier = 'low' | 'high';

export type DeviceSignals = {
  cores?: number;
  memoryGb?: number;
  saveData?: boolean;
  effectiveType?: string;
  reducedData?: boolean;
};

export function resolveDeviceTier(s: DeviceSignals): DeviceTier {
  if (s.saveData || s.reducedData) return 'low';
  if (s.effectiveType && /(^|-)(2g|3g)$/.test(s.effectiveType)) return 'low';
  if (s.memoryGb !== undefined && s.memoryGb <= 4) return 'low';
  if (s.cores !== undefined && s.cores <= 4) return 'low';
  return 'high';
}

type NavigatorHints = Navigator & {
  deviceMemory?: number;
  connection?: { saveData?: boolean; effectiveType?: string };
};

export function detectDeviceTier(): DeviceTier {
  if (typeof navigator === 'undefined') return 'high';
  const nav = navigator as NavigatorHints;
  return resolveDeviceTier({
    cores: nav.hardwareConcurrency || undefined,
    memoryGb: nav.deviceMemory,
    saveData: nav.connection?.saveData,
    effectiveType: nav.connection?.effectiveType,
    reducedData: window.matchMedia?.('(prefers-reduced-data: reduce)').matches,
  });
}

export const MIN_QUALITY_SCALE = 0.5;

/** Steps render resolution down when measured frame spacing lags well behind the target. */
export function nextQualityScale(avgFrameMs: number, targetFrameMs: number, scale: number): number {
  if (avgFrameMs <= targetFrameMs * 1.45) return scale;
  return Math.max(MIN_QUALITY_SCALE, Math.round(scale * 0.75 * 100) / 100);
}
