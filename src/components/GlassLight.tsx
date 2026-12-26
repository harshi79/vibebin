'use client';

import { useEffect } from 'react';
import { detectDeviceTier } from '@/lib/deviceTier';

const LIT = '.card, .glass';

// Moves a soft caustic highlight across whichever glass pane the pointer is
// over, and enables true backdrop refraction on engines that support SVG
// backdrop filters (Chromium).
export default function GlassLight() {
  useEffect(() => {
    const root = document.documentElement;
    const lowTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)').matches;
    const tier = detectDeviceTier();
    root.dataset.tier = tier;
    if ('userAgentData' in navigator && !lowTransparency && tier === 'high') root.dataset.refract = 'on';

    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      return () => {
        delete root.dataset.refract;
        delete root.dataset.tier;
      };
    }

    let lit: HTMLElement | null = null;
    let frame = 0;
    let last: PointerEvent | null = null;

    const apply = () => {
      frame = 0;
      const e = last;
      if (!e) return;
      const target = e.target instanceof Element ? (e.target.closest(LIT) as HTMLElement | null) : null;
      if (lit && lit !== target) delete lit.dataset.lit;
      lit = target;
      if (!target) return;
      const r = target.getBoundingClientRect();
      target.style.setProperty('--gx', `${e.clientX - r.left}px`);
      target.style.setProperty('--gy', `${e.clientY - r.top}px`);
      if (target.dataset.lit !== 'true') target.dataset.lit = 'true';
    };

    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(apply);
    };
    const onLeave = () => {
      if (lit) delete lit.dataset.lit;
      lit = null;
    };

    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      onLeave();
      delete root.dataset.refract;
      delete root.dataset.tier;
    };
  }, []);

  return null;
}
