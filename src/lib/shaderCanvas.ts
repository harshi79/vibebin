'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { detectDeviceTier, nextQualityScale } from './deviceTier';

const VERT = `
attribute vec2 a_pos;
void main() { gl_Position = vec4(a_pos, 0.0, 1.0); }
`;

export type ShaderFrame = {
  gl: WebGLRenderingContext;
  uniform: (name: string) => WebGLUniformLocation | null;
  width: number;
  height: number;
  time: number;
  now: number;
  /** Milliseconds since the previous drawn frame (capped), for frame-rate independent easing. */
  dt: number;
};

export type ShaderOptions = {
  /** Upper bound on redraws per second; slow ambient effects look identical at 30. */
  fps?: number;
};

/** Frame-rate independent version of `value += (target - value) * rate` tuned at 60fps. */
export function ease(value: number, target: number, rate: number, dt: number) {
  return value + (target - value) * (1 - Math.pow(1 - rate, dt / 16.667));
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/**
 * Runs a full-canvas fragment shader. Pauses off-screen and in hidden tabs,
 * renders one still frame under reduced motion, and marks the canvas
 * `data-ready` once a frame is drawn so CSS can fade it in. No WebGL = no-op.
 * Resolution adapts to the device tier and steps down if frames run slow;
 * low-tier devices also get `VB_LOW` defined (fewer noise octaves).
 */
export function useShaderCanvas(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  fragment: string,
  render: (frame: ShaderFrame) => void,
  maxDpr = 1.5,
  { fps = 60 }: ShaderOptions = {},
) {
  const renderRef = useRef(render);
  renderRef.current = render;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl', {
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      preserveDrawingBuffer: false,
      powerPreference: 'low-power',
    });
    if (!gl) return;

    const low = detectDeviceTier() === 'low';
    const vs = compile(gl, gl.VERTEX_SHADER, VERT);
    const fs = compile(gl, gl.FRAGMENT_SHADER, (low ? '#define VB_LOW 1\n' : '') + fragment);
    const program = gl.createProgram();
    const releaseProgram = () => {
      if (program) gl.deleteProgram(program);
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
    };
    if (!vs || !fs || !program) {
      releaseProgram();
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      releaseProgram();
      return;
    }
    gl.useProgram(program);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const locations = new Map<string, WebGLUniformLocation | null>();
    const uniform = (name: string) => {
      if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
      return locations.get(name) ?? null;
    };

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const startTime = performance.now();
    let frame = 0;
    let visible = true;
    let lost = false;
    let scale = low ? 0.65 : 1;
    let lastDraw = 0;
    let sampleMs = 0;
    let samples = 0;
    const frameMs = 1000 / fps;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr) * scale;
      const w = Math.max(1, Math.floor(canvas.clientWidth * dpr));
      const h = Math.max(1, Math.floor(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    };

    const draw = (now: number) => {
      if (lost) return;
      const time = reduced.matches ? 12 : (now - startTime) / 1000;
      const dt = lastDraw ? Math.min(now - lastDraw, 100) : frameMs;
      lastDraw = now;
      renderRef.current({ gl, uniform, width: canvas.width, height: canvas.height, time, now, dt });
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // Average spacing of consecutive drawn frames; gaps (tab switches, pauses) are ignored.
    const measure = (gap: number) => {
      if (gap > 250 || scale <= 0.5) return;
      sampleMs += gap;
      if (++samples < 90) return;
      const next = nextQualityScale(sampleMs / samples, frameMs, scale);
      sampleMs = 0;
      samples = 0;
      if (next !== scale) {
        scale = next;
        resize();
      }
    };

    const loop = (now: number) => {
      const gap = now - lastDraw;
      if (gap >= frameMs - 2) {
        draw(now);
        measure(gap);
      }
      frame = visible && !reduced.matches && !document.hidden ? requestAnimationFrame(loop) : 0;
    };

    const start = () => {
      if (frame || lost || reduced.matches) return;
      lastDraw = 0;
      frame = requestAnimationFrame(loop);
    };

    // The compiled program does not survive a lost context; stop drawing and leave the static backdrop.
    const onContextLost = (e: Event) => {
      e.preventDefault();
      lost = true;
      cancelAnimationFrame(frame);
      frame = 0;
      canvas.dataset.ready = 'false';
    };

    const onVisibility = () => {
      if (!document.hidden) start();
    };

    const onReducedChange = () => {
      resize();
      draw(performance.now());
      start();
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
    });
    io.observe(canvas);

    const ro = new ResizeObserver(() => {
      resize();
      if (!frame) draw(performance.now());
    });
    ro.observe(canvas);

    resize();
    draw(performance.now());
    start();
    canvas.dataset.ready = 'true';

    document.addEventListener('visibilitychange', onVisibility);
    reduced.addEventListener('change', onReducedChange);
    canvas.addEventListener('webglcontextlost', onContextLost);

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      reduced.removeEventListener('change', onReducedChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      if (lost) return;
      gl.deleteBuffer(buffer);
      releaseProgram();
    };
  }, [canvasRef, fragment, maxDpr, fps]);
}

/** Parses `#rgb` / `#rrggbb` into 0–1 floats; returns the fallback otherwise. */
export function hexToRgb(value: unknown, fallback: [number, number, number]): [number, number, number] {
  if (typeof value !== 'string') return fallback;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value.trim());
  if (!m) return fallback;
  const hex = m[1].length === 3 ? m[1].replace(/./g, (c) => c + c) : m[1];
  const n = parseInt(hex, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Liquid glass height field + surface normal (domain-warped fbm), adapted from
 * the MIT "liquid-glass" hero preset by three3d.app. Defines hash/noise/fbm,
 * `liquidHeight(p, t)` and `liquidNormal(p, t)`.
 */
export const GLSL_LIQUID = `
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
  mat2 r = mat2(0.8, 0.6, -0.6, 0.8);
#ifdef VB_LOW
  for (int i = 0; i < 3; i++) {
#else
  for (int i = 0; i < 4; i++) {
#endif
    v += a * noise(p);
    p = r * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

float liquidHeight(vec2 p, float t) {
  vec2 q = vec2(fbm(p + vec2(0.0, t * 0.05)), fbm(p + vec2(5.2, 1.3) - t * 0.04));
  return fbm(p + 2.6 * q);
}

vec3 liquidNormal(vec2 p, float t, out float h) {
  float e = 0.035;
  h = liquidHeight(p, t);
  float hx = liquidHeight(p + vec2(e, 0.0), t) - h;
  float hy = liquidHeight(p + vec2(0.0, e), t) - h;
  return normalize(vec3(-hx, -hy, e * 0.9));
}
`;
