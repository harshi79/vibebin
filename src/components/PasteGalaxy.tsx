'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LANG_COLORS } from '@/components/PasteCard';
import { formatViews } from '@/lib/format';
import { detectDeviceTier } from '@/lib/deviceTier';

export type GalaxyNode = { id: string; title: string; language: string; views: number };


const STAR_VERT = `
attribute float aSeed;
uniform float uTime;
uniform float uPixelRatio;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  float twinkle = 0.55 + 0.45 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 40.0);
  vAlpha = twinkle;
  gl_PointSize = (1.2 + aSeed * 2.4) * uPixelRatio * (14.0 / -mv.z);
  gl_Position = projectionMatrix * mv;
}
`;

const STAR_FRAG = `
precision mediump float;
uniform vec3 uColorA;
uniform vec3 uColorB;
varying float vAlpha;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  float core = smoothstep(0.5, 0.0, d);
  vec3 col = mix(uColorA, uColorB, vAlpha);
  gl_FragColor = vec4(col, core * core * vAlpha * 0.9);
}
`;

function colorFor(language: string) {
  return LANG_COLORS[language] ?? '#71717a';
}

export default function PasteGalaxy({ nodes }: { nodes: GalaxyNode[] }) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<(index: number | null) => void>(() => {});
  const router = useRouter();
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  const languages = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of nodes) counts.set(n.language, (counts.get(n.language) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [nodes]);

  const spotlight = useMemo(
    () => nodes.map((n, i) => ({ n, i })).sort((a, b) => b.n.views - a.n.views).slice(0, 6),
    [nodes],
  );

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount || nodes.length === 0) return;
    let disposed = false;
    let cleanup = () => {};

    // The 3D engine is a large download; fetch it only once the stage is about to scroll into view.
    const nearby = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        nearby.disconnect();
        import('three').then(mountScene);
      },
      { rootMargin: '400px 0px' },
    );
    nearby.observe(mount);

    const mountScene = (THREE: typeof import('three')) => {
      if (disposed) return;
      const low = detectDeviceTier() === 'low';
      let renderer: InstanceType<typeof THREE.WebGLRenderer>;
      try {
        renderer = new THREE.WebGLRenderer({ antialias: !low, alpha: true, powerPreference: 'low-power' });
      } catch {
        return;
      }
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
      const dpr = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.75);
      renderer.setPixelRatio(dpr);
      renderer.setClearColor(0x000000, 0);
      renderer.domElement.setAttribute('aria-hidden', 'true');
      renderer.domElement.className = 'absolute inset-0 h-full w-full';
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x05080d, 0.055);
      const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
      camera.position.set(0, 4.2, 9.5);
      camera.lookAt(0, 0, 0);

      const galaxy = new THREE.Group();
      galaxy.rotation.x = 0.18;
      scene.add(galaxy);

      const armOf = new Map(languages.map(([lang], i) => [lang, i]));
      const arms = Math.max(languages.length, 2);
      const perArm = new Map<string, number>();
      const maxViews = Math.max(1, ...nodes.map((n) => n.views));
      const positions: InstanceType<typeof THREE.Vector3>[] = [];
      const scales: number[] = [];

      nodes.forEach((n) => {
        const arm = armOf.get(n.language) ?? 0;
        const k = perArm.get(n.language) ?? 0;
        perArm.set(n.language, k + 1);
        const r = 1.1 + k * 0.42 + ((n.id.charCodeAt(0) % 7) / 7) * 0.3;
        const angle = (arm / arms) * Math.PI * 2 + r * 0.75;
        const y = (((n.id.charCodeAt(1) || 0) % 11) / 11 - 0.5) * 0.7;
        positions.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
        scales.push(0.09 + Math.sqrt(n.views / maxViews) * 0.16);
      });

      const geo = new THREE.IcosahedronGeometry(1, 1);
      const mat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const mesh = new THREE.InstancedMesh(geo, mat, nodes.length);
      const dummy = new THREE.Object3D();
      const color = new THREE.Color();
      nodes.forEach((n, i) => {
        dummy.position.copy(positions[i]);
        dummy.scale.setScalar(scales[i]);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        mesh.setColorAt(i, color.set(colorFor(n.language)));
      });
      galaxy.add(mesh);

      const haloGeo = new THREE.IcosahedronGeometry(1, 1);
      const haloMat = new THREE.MeshBasicMaterial({ color: 0xf6c177, wireframe: true, transparent: true, opacity: 0 });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      galaxy.add(halo);

      const linePts: number[] = [];
      const lineCols: number[] = [];
      nodes.forEach((n, i) => {
        const c = color.set(colorFor(n.language));
        linePts.push(0, 0, 0, positions[i].x, positions[i].y, positions[i].z);
        lineCols.push(c.r * 0.05, c.g * 0.05, c.b * 0.05, c.r * 0.45, c.g * 0.45, c.b * 0.45);
      });
      const lineGeo = new THREE.BufferGeometry();
      lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3));
      lineGeo.setAttribute('color', new THREE.Float32BufferAttribute(lineCols, 3));
      const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending });
      galaxy.add(new THREE.LineSegments(lineGeo, lineMat));

      const coreGeo = new THREE.IcosahedronGeometry(0.32, 2);
      const coreMat = new THREE.MeshBasicMaterial({ color: 0x5eead4, wireframe: true, transparent: true, opacity: 0.55 });
      const core = new THREE.Mesh(coreGeo, coreMat);
      galaxy.add(core);

      const STAR_COUNT = low ? 700 : 1400;
      const starPos = new Float32Array(STAR_COUNT * 3);
      const starSeed = new Float32Array(STAR_COUNT);
      for (let i = 0; i < STAR_COUNT; i++) {
        const r = 2 + Math.random() * 16;
        const a = Math.random() * Math.PI * 2;
        starPos[i * 3] = Math.cos(a) * r;
        starPos[i * 3 + 1] = (Math.random() - 0.5) * 6;
        starPos[i * 3 + 2] = Math.sin(a) * r;
        starSeed[i] = Math.random();
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('aSeed', new THREE.BufferAttribute(starSeed, 1));
      const starMat = new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: dpr },
          uColorA: { value: new THREE.Color(0x5eead4) },
          uColorB: { value: new THREE.Color(0xf6c177) },
        },
      });
      const stars = new THREE.Points(starGeo, starMat);
      scene.add(stars);

      const raycaster = new THREE.Raycaster();
      const ndc = new THREE.Vector2(9, 9);
      const projected = new THREE.Vector3();
      let hovered: number | null = null;
      let pinned: number | null = null;
      let dragging = false;
      let dragMoved = 0;
      let lastX = 0;
      let spin = 0;
      let targetSpin = 0;
      let frame = 0;
      let visible = true;
      const start = performance.now();

      const resize = () => {
        const w = mount.clientWidth;
        const h = mount.clientHeight;
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(h, 1);
        camera.position.z = w < 640 ? 12.5 : 9.5;
        camera.updateProjectionMatrix();
      };

      const active = () => (pinned ?? hovered);

      let shown: number | null = null;
      const syncHover = () => {
        const idx = active();
        if (idx !== shown) {
          shown = idx;
          setHoverIndex(idx);
        }
        const tip = tooltipRef.current;
        if (idx === null || !tip) return;
        projected.copy(positions[idx]).applyMatrix4(galaxy.matrixWorld).project(camera);
        const x = ((projected.x + 1) / 2) * mount.clientWidth;
        const y = ((1 - projected.y) / 2) * mount.clientHeight;
        tip.style.left = `${Math.min(Math.max(x, 110), mount.clientWidth - 110)}px`;
        tip.style.top = `${Math.min(Math.max(y, 72), mount.clientHeight - 16)}px`;
        tip.style.visibility = 'visible';
      };

      const render = (now: number) => {
        const still = reduced.matches;
        const t = still ? 4 : (now - start) / 1000;
        if (!still && !dragging) targetSpin += 0.0016;
        spin += (targetSpin - spin) * 0.08;
        galaxy.rotation.y = spin;
        stars.rotation.y = spin * 0.25;
        core.rotation.x = t * 0.3;
        core.rotation.y = t * 0.2;
        starMat.uniforms.uTime.value = t;

        if (!dragging && pinned === null) {
          raycaster.setFromCamera(ndc, camera);
          const hit = raycaster.intersectObject(mesh)[0];
          const next = hit?.instanceId ?? null;
          if (next !== hovered) {
            hovered = next;
            mount.style.cursor = next === null ? 'grab' : 'pointer';
          }
        }

        const idx = active();
        if (idx !== null) {
          halo.position.copy(positions[idx]);
          halo.scale.setScalar(scales[idx] * 2.1 + (still ? 0 : Math.sin(t * 4) * 0.02));
          halo.rotation.y = t;
          haloMat.opacity += (0.9 - haloMat.opacity) * 0.2;
        } else {
          haloMat.opacity += (0 - haloMat.opacity) * 0.2;
        }

        renderer.render(scene, camera);
        syncHover();
      };

      const settled = () =>
        Math.abs(targetSpin - spin) < 1e-4 && Math.abs(haloMat.opacity - (active() === null ? 0 : 0.9)) < 0.01;

      const loop = (now: number) => {
        render(now);
        const keepGoing = visible && !document.hidden && (!reduced.matches || dragging || !settled());
        frame = keepGoing ? requestAnimationFrame(loop) : 0;
      };
      const kick = () => {
        if (!frame) frame = requestAnimationFrame(loop);
      };

      highlightRef.current = (index) => {
        pinned = index;
        kick();
      };

      const toNdc = (e: PointerEvent) => {
        const r = mount.getBoundingClientRect();
        ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      };

      const onDown = (e: PointerEvent) => {
        if ((e.target as Element).closest('a')) return;
        dragging = true;
        dragMoved = 0;
        lastX = e.clientX;
        pinned = null;
        toNdc(e);
        mount.setPointerCapture(e.pointerId);
      };
      const onMove = (e: PointerEvent) => {
        toNdc(e);
        if (dragging) {
          const dx = e.clientX - lastX;
          dragMoved += Math.abs(dx);
          lastX = e.clientX;
          targetSpin += dx * 0.006;
        }
        kick();
      };
      const onUp = (e: PointerEvent) => {
        dragging = false;
        if (mount.hasPointerCapture(e.pointerId)) mount.releasePointerCapture(e.pointerId);
        if (dragMoved > 6) return;
        toNdc(e);
        raycaster.setFromCamera(ndc, camera);
        const hit = raycaster.intersectObject(mesh)[0]?.instanceId;
        if (hit === undefined) {
          pinned = null;
          return;
        }
        if (e.pointerType === 'mouse') router.push(`/p/${nodes[hit].id}`);
        else pinned = hit;
      };
      const onLeave = () => {
        ndc.set(9, 9);
        hovered = null;
        kick();
      };
      const onCancel = (e: PointerEvent) => {
        dragging = false;
        if (mount.hasPointerCapture(e.pointerId)) mount.releasePointerCapture(e.pointerId);
        kick();
      };
      const onContextLost = (e: Event) => {
        e.preventDefault();
        cancelAnimationFrame(frame);
        frame = 0;
      };
      const onContextRestored = () => kick();

      const io = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (visible) kick();
      });
      io.observe(mount);
      const ro = new ResizeObserver(() => {
        resize();
        kick();
      });
      ro.observe(mount);
      const onVisibility = () => {
        if (!document.hidden) kick();
      };

      mount.addEventListener('pointerdown', onDown);
      mount.addEventListener('pointermove', onMove);
      mount.addEventListener('pointerup', onUp);
      mount.addEventListener('pointerleave', onLeave);
      mount.addEventListener('pointercancel', onCancel);
      renderer.domElement.addEventListener('webglcontextlost', onContextLost);
      renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);
      document.addEventListener('visibilitychange', onVisibility);

      resize();
      kick();
      setReady(true);

      cleanup = () => {
        cancelAnimationFrame(frame);
        io.disconnect();
        ro.disconnect();
        mount.removeEventListener('pointerdown', onDown);
        mount.removeEventListener('pointermove', onMove);
        mount.removeEventListener('pointerup', onUp);
        mount.removeEventListener('pointerleave', onLeave);
        mount.removeEventListener('pointercancel', onCancel);
        renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
        renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
        document.removeEventListener('visibilitychange', onVisibility);
        [geo, haloGeo, lineGeo, coreGeo, starGeo].forEach((g) => g.dispose());
        [mat, haloMat, lineMat, coreMat, starMat].forEach((m) => m.dispose());
        mesh.dispose();
        renderer.forceContextLoss();
        renderer.dispose();
        renderer.domElement.remove();
      };
    };

    return () => {
      disposed = true;
      nearby.disconnect();
      highlightRef.current = () => {};
      cleanup();
    };
  }, [nodes, languages, router]);

  if (nodes.length === 0) return null;
  const active = hoverIndex !== null ? nodes[hoverIndex] : null;

  return (
    <div className="card overflow-hidden">
      <div
        ref={mountRef}
        className="galaxy-stage relative h-[380px] touch-pan-y select-none sm:h-[460px]"
        style={{ cursor: 'grab' }}
      >
        {!ready && (
          <div className="absolute inset-0 grid place-items-center font-mono text-xs uppercase tracking-[0.2em] text-zinc-400">
            Plotting pastes…
          </div>
        )}
        {active && (
          <div ref={tooltipRef} className="galaxy-tooltip pointer-events-none absolute z-10" style={{ visibility: 'hidden' }}>
            <p className="line-clamp-2 text-sm font-bold text-white">{active.title}</p>
            <p className="mt-1 flex items-center gap-2 font-mono text-[11px] text-zinc-400">
              <span className="h-2 w-2 rounded-full" style={{ background: colorFor(active.language) }} />
              {active.language} · {formatViews(active.views)} views
            </p>
            <Link href={`/p/${active.id}`} className="pointer-events-auto mt-2 inline-block font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-brand-300 hover:text-brand-200">
              Open paste →
            </Link>
          </div>
        )}
        <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-1.5">
          {languages.slice(0, 6).map(([lang, count]) => (
            <span key={lang} className="pill !py-0.5 !text-[10px] backdrop-blur">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: colorFor(lang) }} />
              {lang} {count}
            </span>
          ))}
        </div>
        <p className="pointer-events-none absolute bottom-3 right-4 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400 sm:block">
          Drag to orbit · click a star
        </p>
      </div>

      <div className="border-t border-[color:var(--vb-line)] px-4 py-3">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-zinc-400">Brightest stars</p>
        <ul className="mt-2 flex flex-wrap gap-2">
          {spotlight.map(({ n, i }) => (
            <li key={n.id}>
              <Link
                href={`/p/${n.id}`}
                onMouseEnter={() => highlightRef.current(i)}
                onMouseLeave={() => highlightRef.current(null)}
                onFocus={() => highlightRef.current(i)}
                onBlur={() => highlightRef.current(null)}
                className="effect-chip flex max-w-[16rem] items-center gap-2 rounded-sm px-2.5 py-1.5 text-xs"
              >
                <span className="h-2 w-2 flex-none rounded-full" style={{ background: colorFor(n.language) }} />
                <span className="truncate">{n.title}</span>
                <span className="flex-none font-mono text-[10px] text-zinc-400">{formatViews(n.views)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
