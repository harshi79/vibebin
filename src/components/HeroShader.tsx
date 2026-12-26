'use client';

import { useEffect, useRef } from 'react';
import { GLSL_LIQUID, useShaderCanvas } from '@/lib/shaderCanvas';

// A monospace field of procedural code glyphs seen through a sheet of liquid
// glass: the liquid surface normal bends each pixel's lookup into the glyph
// grid (refraction), and the same surface throws specular and fresnel light.
const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_hover;
uniform vec3 u_ripple;
${GLSL_LIQUID}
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
  vec2 frag0 = gl_FragCoord.xy;
  float aspect = u_res.x / u_res.y;
  vec2 uv0 = frag0 / u_res;
  vec2 here = vec2(uv0.x * aspect, uv0.y);
  vec2 m = vec2(u_mouse.x * aspect, u_mouse.y);
  float md = distance(here, m);
  float lens = u_hover * smoothstep(0.32, 0.0, md);

  float rd = distance(here, vec2(u_ripple.x * aspect, u_ripple.y));
  float age = u_ripple.z;
  float ring = smoothstep(0.05, 0.0, abs(rd - age * 0.9)) * smoothstep(1.4, 0.0, age);

  float h;
  vec3 n = liquidNormal(here * 1.6, u_time * 0.5, h);
  vec2 frag = frag0 + n.xy * (22.0 + 40.0 * lens + 60.0 * ring);

  float cellSize = 14.0;
  vec2 cell = floor(frag / cellSize);
  vec2 inCell = fract(frag / cellSize);
  vec2 uv = (cell + 0.5) * cellSize / u_res;
  vec2 p = vec2(uv.x * aspect, uv.y) * 2.2;
  float t = u_time * 0.06;
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  float field = fbm(p + 2.4 * q + vec2(t * 1.5, -t));

  float level = clamp(field * 1.25 - 0.2 + lens * 0.5 + ring * 0.8, 0.0, 1.0);
  float flicker = 0.85 + 0.15 * hash(cell + floor(u_time * 3.0));
  float g = glyph(inCell, level) * flicker;

  vec3 aqua = vec3(0.37, 0.92, 0.83);
  vec3 sky = vec3(0.49, 0.83, 0.99);
  vec3 amber = vec3(0.96, 0.76, 0.47);
  vec3 col = mix(mix(aqua, sky, smoothstep(0.35, 0.8, h)), amber, clamp(lens * 1.2 + ring, 0.0, 1.0));
  float intensity = g * (0.06 + level * 0.3);

  vec3 l = normalize(vec3(m - here, 0.8));
  float spec = pow(clamp(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 28.0);
  float fres = pow(1.0 - n.z, 2.0);

  float vignette = smoothstep(1.25, 0.25, distance(uv0, vec2(0.5, 0.55)));
  vec3 base = vec3(0.02, 0.031, 0.051);
  vec3 glassLight = aqua * fres * 0.5 + vec3(0.92, 0.98, 1.0) * spec * (0.06 + 0.22 * u_hover);
  gl_FragColor = vec4(base + (col * intensity + glassLight) * vignette, 1.0);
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
