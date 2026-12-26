'use client';

import { useMemo, useRef } from 'react';
import { hexToRgb, useShaderCanvas } from '@/lib/shaderCanvas';

// Layered aurora curtains in the profile's colors over a fine glyph-dot grid.
const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_a;
uniform vec3 u_b;
uniform vec3 u_c;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
             mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

float curtain(vec2 uv, float offset, float speed, float t) {
  float n = noise(vec2(uv.x * 2.2 + offset, t * speed)) * 0.6 + noise(vec2(uv.x * 5.0 - offset, t * speed * 1.7)) * 0.25;
  float center = 0.35 + n * 0.5;
  float band = exp(-pow((uv.y - center) * 5.5, 2.0));
  float rays = 0.6 + 0.4 * noise(vec2(uv.x * 40.0 + offset, t * 0.4));
  return band * rays;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res;
  float t = u_time * 0.12;
  vec3 col = vec3(0.047, 0.055, 0.063);
  col += u_a * curtain(uv, 0.0, 1.0, t) * 0.55;
  col += u_b * curtain(uv, 3.7, 0.8, t + 10.0) * 0.5;
  col += u_c * curtain(uv, 7.1, 1.3, t + 20.0) * 0.4;

  vec2 cell = fract(gl_FragCoord.xy / 10.0) - 0.5;
  float dotMask = step(length(cell), 0.12);
  col += dotMask * 0.05 * (u_a + u_c);

  gl_FragColor = vec4(col, 1.0);
}
`;

type Props = { from: string; accent: string; to: string };

export default function ProfileBannerShader({ from, accent, to }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const colors = useMemo(
    () => ({
      a: hexToRgb(from, [0.29, 0.87, 0.5]),
      b: hexToRgb(accent, [0.89, 0.7, 0.25]),
      c: hexToRgb(to, [0.13, 0.83, 0.93]),
    }),
    [from, accent, to],
  );

  useShaderCanvas(
    canvasRef,
    FRAG,
    ({ gl, uniform, width, height, time }) => {
      gl.uniform2f(uniform('u_res'), width, height);
      gl.uniform1f(uniform('u_time'), time);
      gl.uniform3f(uniform('u_a'), ...colors.a);
      gl.uniform3f(uniform('u_b'), ...colors.b);
      gl.uniform3f(uniform('u_c'), ...colors.c);
    },
    1,
  );

  return <canvas ref={canvasRef} aria-hidden className="hero-shader absolute inset-0 h-full w-full" />;
}
