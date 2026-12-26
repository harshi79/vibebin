'use client';

import { useMemo, useRef } from 'react';
import { GLSL_LIQUID, hexToRgb, useShaderCanvas } from '@/lib/shaderCanvas';

// Layered aurora curtains in the profile's colors behind a pane of liquid glass.
const FRAG = `
precision mediump float;
uniform vec2 u_res;
uniform float u_time;
uniform vec3 u_a;
uniform vec3 u_b;
uniform vec3 u_c;

${GLSL_LIQUID}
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
  vec3 col = vec3(0.02, 0.031, 0.051);
  col += u_a * curtain(uv, 0.0, 1.0, t) * 0.55;
  col += u_b * curtain(uv, 3.7, 0.8, t + 10.0) * 0.5;
  col += u_c * curtain(uv, 7.1, 1.3, t + 20.0) * 0.4;

  float h;
  vec3 n = liquidNormal(vec2(uv.x * u_res.x / u_res.y, uv.y) * 1.4, u_time * 0.4, h);
  float fres = pow(1.0 - n.z, 2.0);
  float spec = pow(clamp(dot(n, normalize(vec3(0.35, 0.5, 1.0))), 0.0, 1.0), 36.0);
  col += (u_a + u_b) * 0.5 * fres * 0.45 + vec3(1.0) * spec * 0.12;

  vec2 cell = fract(gl_FragCoord.xy / 10.0) - 0.5;
  col += step(length(cell), 0.1) * 0.03 * (u_a + u_c);

  gl_FragColor = vec4(col, 1.0);
}
`;

type Props = { from: string; accent: string; to: string };

export default function ProfileBannerShader({ from, accent, to }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const colors = useMemo(
    () => ({
      a: hexToRgb(from, [0.37, 0.92, 0.83]),
      b: hexToRgb(accent, [0.96, 0.76, 0.47]),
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
    { fps: 30 },
  );

  return <canvas ref={canvasRef} aria-hidden className="hero-shader absolute inset-0 h-full w-full" />;
}
