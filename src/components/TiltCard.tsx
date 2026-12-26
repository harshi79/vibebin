'use client';

import { useEffect, useRef } from 'react';

type Props = {
  children: React.ReactNode;
  className?: string;
  max?: number;
};

/** Perspective tilt + glare that follows a mouse pointer; inert for touch and reduced motion. */
export default function TiltCard({ children, className = '', max = 7 }: Props) {
  const ref = useRef<HTMLDivElement | null>(null);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = ref.current;
    if (!el) return;
    const { clientX, clientY } = e;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      const r = el.getBoundingClientRect();
      const px = (clientX - r.left) / r.width;
      const py = (clientY - r.top) / r.height;
      el.style.setProperty('--tilt-rx', `${((0.5 - py) * max).toFixed(2)}deg`);
      el.style.setProperty('--tilt-ry', `${((px - 0.5) * max).toFixed(2)}deg`);
      el.style.setProperty('--tilt-gx', `${(px * 100).toFixed(1)}%`);
      el.style.setProperty('--tilt-gy', `${(py * 100).toFixed(1)}%`);
      el.dataset.tilting = 'true';
    });
  };

  const onLeave = () => {
    const el = ref.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    el.style.setProperty('--tilt-rx', '0deg');
    el.style.setProperty('--tilt-ry', '0deg');
    delete el.dataset.tilting;
  };

  return (
    <div className={`tilt-stage ${className}`}>
      <div ref={ref} className="tilt-card" onPointerMove={onMove} onPointerLeave={onLeave}>
        {children}
        <span aria-hidden className="tilt-glare" />
      </div>
    </div>
  );
}
