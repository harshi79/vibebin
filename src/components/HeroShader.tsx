'use client';

import { useEffect, useRef } from 'react';
import { useShaderCanvas } from '@/lib/shaderCanvas';

// Domain-warped flow field quantized into a monospace cell grid; each cell draws
// a procedural glyph (dot, dash, plus, block) whose density follows the field.
const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_hover;
uniform vec3 u_ripple;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = p * 2.03 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float glyph(vec2 c, float level) {
  vec2 d = abs(c - 0.5);
  float dotG = step(length(c - 0.5), 0.12);
  float dash = step(d.y, 0.07) * step(d.x, 0.32);
  float plus = max(dash, step(d.x, 0.07) * step(d.y, 0.32));
  float block = step(d.x, 0.36) * step(d.y, 0.4);
  float g = 0.0;
  g = mix(g, dotG, step(0.22, level));
  g = mix(g, dash, step(0.42, level));
  g = mix(g, plus, step(0.6, level));
  g = mix(g, block, step(0.8, level));
  return g;
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float cellSize = 14.0;
  vec2 cell = floor(frag / cellSize);
  vec2 inCell = fract(frag / cellSize);
  vec2 center = (cell + 0.5) * cellSize;

  float aspect = u_res.x / u_res.y;
  vec2 uv = center / u_res;
  vec2 p = vec2(uv.x * aspect, uv.y) * 2.2;
  float t = u_time * 0.06;

  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  float field = fbm(p + 2.4 * q + vec2(t * 1.5, -t));

  vec2 m = vec2(u_mouse.x * aspect, u_mouse.y);
  vec2 here = vec2(uv.x * aspect, uv.y);
  float md = distance(here, m);
  float lens = u_hover * smoothstep(0.32, 0.0, md);

  float rd = distance(here, vec2(u_ripple.x * aspect, u_ripple.y));
  float age = u_ripple.z;
  float ring = smoothstep(0.05, 0.0, abs(rd - age * 0.9)) * smoothstep(1.4, 0.0, age);

  float level = clamp(field * 1.25 - 0.18 + lens * 0.55 + ring * 0.8, 0.0, 1.0);
  float flicker = 0.85 + 0.15 * hash(cell + floor(u_time * 3.0));
  float g = glyph(inCell, level) * flicker;

  vec3 green = vec3(0.29, 0.87, 0.5);
  vec3 amber = vec3(0.89, 0.70, 0.25);
  vec3 col = mix(green, amber, clamp(lens * 1.2 + ring, 0.0, 1.0));
  float intensity = g * (0.08 + level * 0.34);

  float scan = 0.92 + 0.08 * sin(frag.y * 0.9);
  float vignette = smoothstep(1.25, 0.25, distance(uv, vec2(0.5, 0.55)));
  vec3 base = vec3(0.047, 0.055, 0.063);
  gl_FragColor = vec4(base + col * intensity * scan * vignette, 1.0);
}
`;

export default function HeroShader({ className = '' }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointer = useRef({ tx: 0.7, ty: 0.6, th: 0, x: 0.7, y: 0.6, h: 0 });
  const ripple = useRef({ x: 0.5, y: 0.5, start: -1e5 });

  useShaderCanvas(canvasRef, FRAG, ({ gl, uniform, width, height, time, now }) => {
    const p = pointer.current;
    p.x += (p.tx - p.x) * 0.08;
    p.y += (p.ty - p.y) * 0.08;
    p.h += (p.th - p.h) * 0.06;
    gl.uniform2f(uniform('u_res'), width, height);
    gl.uniform1f(uniform('u_time'), time);
    gl.uniform2f(uniform('u_mouse'), p.x, p.y);
    gl.uniform1f(uniform('u_hover'), p.h);
    gl.uniform3f(uniform('u_ripple'), ripple.current.x, ripple.current.y, (now - ripple.current.start) / 1000);
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const toLocal = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width,
        y: 1 - (e.clientY - r.top) / r.height,
        inside: e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right,
      };
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const l = toLocal(e);
      pointer.current.tx = l.x;
      pointer.current.ty = l.y;
      pointer.current.th = l.inside ? 1 : 0;
    };
    const onDown = (e: PointerEvent) => {
      const l = toLocal(e);
      if (!l.inside) return;
      ripple.current = { x: l.x, y: l.y, start: performance.now() };
    };
    const onLeave = () => {
      pointer.current.th = 0;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerdown', onDown);
      document.documentElement.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={`hero-shader ${className}`} />;
}
