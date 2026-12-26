'use client';

import { useEffect, useRef } from 'react';
import { GLSL_LIQUID, ease, useShaderCanvas } from '@/lib/shaderCanvas';

// Full-viewport liquid glass light field: a slow refracting surface lit by a
// light that follows the pointer, tinted with the aqua / sky / amber palette.
const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform float u_scroll;
${GLSL_LIQUID}
void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float aspect = u_res.x / u_res.y;
  vec2 p = vec2(uv.x * aspect, uv.y) * 1.5 + vec2(0.0, u_scroll * 0.35);
  float t = u_time;
  float h;
  vec3 n = liquidNormal(p, t, h);

  vec2 m = vec2(u_mouse.x * aspect, u_mouse.y) * 1.5 + vec2(0.0, u_scroll * 0.35);
  vec3 l = normalize(vec3(m - p, 0.9));
  vec3 hv = normalize(l + vec3(0.0, 0.0, 1.0));
  float diff = clamp(dot(n, l), 0.0, 1.0);
  float spec = pow(clamp(dot(n, hv), 0.0, 1.0), 28.0);
  float fres = pow(1.0 - n.z, 2.0);
  float glow = exp(-dot(m - p, m - p) * 1.6);

  vec3 base = vec3(0.02, 0.031, 0.051);
  vec3 teal = vec3(0.08, 0.62, 0.58);
  vec3 sky = vec3(0.2, 0.5, 0.86);
  vec3 amber = vec3(0.96, 0.72, 0.42);
  vec3 tint = mix(teal, sky, smoothstep(0.3, 0.75, h));
  tint = mix(tint, amber, smoothstep(0.58, 0.95, fbm(p * 0.6 - t * 0.02)) * 0.5);

  vec3 col = base
    + tint * (0.05 + 0.1 * diff) * (0.4 + 0.6 * h)
    + tint * fres * 0.6
    + vec3(0.9, 0.97, 1.0) * spec * (0.05 + 0.16 * glow)
    + teal * glow * 0.035;
  col *= 1.0 - 0.45 * length(uv - 0.5);
  gl_FragColor = vec4(col, 1.0);
}
`;

export default function AmbientGlass() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const state = useRef({ tx: 0.65, ty: 0.7, x: 0.65, y: 0.7, scroll: 0, s: 0 });

  useShaderCanvas(
    canvasRef,
    FRAG,
    ({ gl, uniform, width, height, time, dt }) => {
      const s = state.current;
      s.x = ease(s.x, s.tx, 0.04, dt);
      s.y = ease(s.y, s.ty, 0.04, dt);
      s.s = ease(s.s, s.scroll, 0.06, dt);
      gl.uniform2f(uniform('u_res'), width, height);
      gl.uniform1f(uniform('u_time'), time * 0.6);
      gl.uniform2f(uniform('u_mouse'), s.x, s.y);
      gl.uniform1f(uniform('u_scroll'), s.s);
    },
    0.5,
    { fps: 30 },
  );

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      state.current.tx = e.clientX / window.innerWidth;
      state.current.ty = 1 - e.clientY / window.innerHeight;
    };
    const onScroll = () => {
      state.current.scroll = window.scrollY / Math.max(1, window.innerHeight);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="ambient-glass hero-shader pointer-events-none fixed inset-0 -z-10 h-full w-full" />;
}
