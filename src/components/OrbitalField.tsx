'use client';

import { useEffect, useRef } from 'react';
import { useShaderCanvas } from '@/lib/shaderCanvas';

// Adapted from the "Orbital Field" hero preset by three3d.app (MIT license), recolored to the VibeBin palette.
const FRAG = `
precision mediump float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;

float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
mat2 rot(float a){ float c = cos(a); float s = sin(a); return mat2(c, -s, s, c); }

vec3 orbit(vec2 p, vec2 m, float t){
  vec3 col = vec3(0.047, 0.055, 0.063);
  p -= m * 0.07;
  p = rot(0.18 + m.x * 0.12) * p;
  float tilt = 0.36 + m.y * 0.08;
  col += vec3(0.89, 0.70, 0.25) * 0.012 / (dot(p, p) + 0.012);
  for (int i = 0; i < 4; i++){
    float rr = 0.25 + float(i) * 0.17;
    float ring = abs(length(p / vec2(1.6, tilt)) - rr);
    col += vec3(0.35, 0.6, 0.45) * exp(-ring * 260.0) * 0.08;
  }
  for (int i = 0; i < 72; i++){
    float fi = float(i);
    float ri = floor(hash(vec2(fi, 1.3)) * 4.0);
    float r = 0.25 + ri * 0.17 + (hash(vec2(fi, 9.1)) - 0.5) * 0.03;
    float a = fi * 2.39996 + t * (0.32 / (r + 0.15));
    vec2 c = vec2(cos(a) * r * 1.6, sin(a) * r * tilt);
    float front = 0.5 + 0.5 * sin(a);
    vec2 dv = p - c;
    float d2 = dot(dv, dv);
    vec3 pc = mix(vec3(0.29, 0.87, 0.5), vec3(0.89, 0.70, 0.25), step(0.62, hash(vec2(fi, 7.0))));
    col += pc * (0.000035 + 0.00006 * front) / (d2 + 0.00004);
  }
  return col;
}

void main(){
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 p = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
  vec3 col = orbit(p, uMouse, uTime) * 1.4;
  float v = smoothstep(1.35, 0.2, length((uv - 0.5) * vec2(uRes.x / uRes.y, 1.0)));
  col *= mix(0.5, 1.0, v);
  col = col / (1.0 + col * 0.35);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

export default function OrbitalField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointer = useRef({ tx: 0, ty: 0, x: 0, y: 0 });

  useShaderCanvas(canvasRef, FRAG, ({ gl, uniform, width, height, time }) => {
    const p = pointer.current;
    p.x += (p.tx - p.x) * 0.05;
    p.y += (p.ty - p.y) * 0.05;
    gl.uniform2f(uniform('uRes'), width, height);
    gl.uniform1f(uniform('uTime'), time);
    gl.uniform2f(uniform('uMouse'), p.x, p.y);
  });

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.tx = e.clientX / window.innerWidth - 0.5;
      pointer.current.ty = 0.5 - e.clientY / window.innerHeight;
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="hero-shader absolute inset-0 h-full w-full" />;
}
