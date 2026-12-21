'use client';

import { useEffect, useRef, useState } from 'react';

export default function AnimatedStat({
  label,
  value,
  delay = 0,
}: {
  label: string;
  value: number;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        setLive(true);
        const start = performance.now() + delay;
        const duration = 900;
        const tick = (now: number) => {
          const t = Math.min(Math.max((now - start) / duration, 0), 1);
          const eased = 1 - Math.pow(1 - t, 3);
          setShown(Math.round(value * eased));
          if (t < 1) raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
      },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, delay]);

  return (
    <div ref={ref} className={`card admin-stat p-4 ${live ? 'is-live' : ''}`}>
      <p className="font-mono text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">{label}</p>
      <p className="stat-value mt-1 text-3xl font-black tabular-nums tracking-tight text-white">
        {shown.toLocaleString()}
      </p>
    </div>
  );
}
