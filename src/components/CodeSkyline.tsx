'use client';

import { useEffect, useRef, useState } from 'react';
import { LINE_BLANK, LINE_COMMENT, LINE_DECL, type CodeMapData } from '@/lib/codeAnalysis';
import { detectDeviceTier } from '@/lib/deviceTier';

type Props = {
  data: CodeMapData;
  /** Visible line range in the viewer (1-based, inclusive), or null. */
  visible: { start: number; end: number } | null;
  onPick: (line: number) => void;
};

const KIND_COLORS: Record<number, number> = {
  [LINE_BLANK]: 0x16232c,
  [LINE_COMMENT]: 0x56707e,
  [LINE_DECL]: 0xf6c177,
};
const CODE_COLOR = 0x5eead4;

function layout(count: number) {
  const cols = Math.min(96, Math.max(16, Math.ceil(Math.sqrt(count * 2.6))));
  const rows = Math.ceil(count / cols);
  return { cols, rows };
}

export default function CodeSkyline({ data, visible, onPick }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const tipRef = useRef<HTMLDivElement | null>(null);
  const visibleRef = useRef(visible);
  const onPickRef = useRef(onPick);
  const syncVisibleRef = useRef<() => void>(() => {});
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  onPickRef.current = onPick;

  useEffect(() => {
    visibleRef.current = visible;
    syncVisibleRef.current();
  }, [visible]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let disposed = false;
    let cleanup = () => {};

    import('three')
      .then((THREE) => {
        if (disposed) return;
        const low = detectDeviceTier() === 'low';
        let renderer: InstanceType<typeof THREE.WebGLRenderer>;
        try {
          renderer = new THREE.WebGLRenderer({ antialias: !low, alpha: true, powerPreference: 'low-power' });
        } catch {
          setStatus('failed');
          return;
        }
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, low ? 1.25 : 1.75));
        renderer.setClearColor(0x000000, 0);
        renderer.domElement.setAttribute('aria-hidden', 'true');
        renderer.domElement.className = 'absolute inset-0 h-full w-full';
        mount.appendChild(renderer.domElement);

        const count = data.heights.length;
        const { cols, rows } = layout(count);
        const scene = new THREE.Scene();
        scene.fog = new THREE.Fog(0x05080d, 30, 140);
        const city = new THREE.Group();
        scene.add(city);

        const geo = new THREE.BoxGeometry(0.78, 1, 0.78);
        geo.translate(0, 0.5, 0);
        const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
        const mesh = new THREE.InstancedMesh(geo, mat, count);
        const dummy = new THREE.Object3D();
        const base: InstanceType<typeof THREE.Color>[] = [];
        const tmp = new THREE.Color();
        const lit = new THREE.Color(0xffffff);
        const ox = (cols - 1) / 2;
        const oz = (rows - 1) / 2;

        for (let i = 0; i < count; i++) {
          const c = i % cols;
          const r = Math.floor(i / cols);
          const kind = data.kinds[i];
          const h = kind === LINE_BLANK ? 0.06 : 0.25 + (data.heights[i] / 120) * 5.5 + (kind === LINE_DECL ? 1.2 : 0);
          dummy.position.set(c - ox, 0, r - oz);
          dummy.scale.set(1, h, 1);
          dummy.updateMatrix();
          mesh.setMatrixAt(i, dummy.matrix);
          const color = new THREE.Color(KIND_COLORS[kind] ?? CODE_COLOR);
          if (kind !== LINE_BLANK && kind !== LINE_DECL) {
            color.multiplyScalar(Math.max(0.42, 1 - data.indents[i] / 24));
          }
          base.push(color);
          mesh.setColorAt(i, color);
        }
        mesh.computeBoundingSphere();
        city.add(mesh);

        const grid = new THREE.GridHelper(Math.max(cols, rows) + 6, Math.max(cols, rows) + 6, 0x1d3a44, 0x0c1a22);
        grid.position.y = -0.01;
        city.add(grid);

        const beaconGeo = new THREE.BoxGeometry(0.98, 1, 0.98);
        beaconGeo.translate(0, 0.5, 0);
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xf6c177, wireframe: true, transparent: true, opacity: 0 });
        const beacon = new THREE.Mesh(beaconGeo, beaconMat);
        city.add(beacon);

        scene.add(new THREE.HemisphereLight(0xe0fbff, 0x05080d, 1.6));
        const sun = new THREE.DirectionalLight(0xffffff, 1.4);
        sun.position.set(-20, 40, 25);
        scene.add(sun);

        const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 400);
        const span = Math.max(cols, rows * 1.6);
        let azimuth = -0.55;
        let targetAzimuth = azimuth;
        let elevation = 0.78;

        const placeCamera = () => {
          const dist = span * 1.05 + 8;
          camera.position.set(
            Math.sin(azimuth) * Math.cos(elevation) * dist,
            Math.sin(elevation) * dist,
            Math.cos(azimuth) * Math.cos(elevation) * dist,
          );
          camera.lookAt(0, 1, 0);
        };

        const raycaster = new THREE.Raycaster();
        const ndc = new THREE.Vector2(9, 9);
        const projected = new THREE.Vector3();
        let hovered: number | null = null;
        let lastLit: [number, number] | null = null;
        let frame = 0;
        let dragging = false;
        let moved = 0;
        let lastX = 0;
        let lastY = 0;

        const towerTop = (i: number) => {
          mesh.getMatrixAt(i, dummy.matrix);
          dummy.matrix.decompose(dummy.position, dummy.quaternion, dummy.scale);
          return { pos: dummy.position.clone(), h: dummy.scale.y };
        };

        const lineOf = (i: number) => i * data.bucket + 1;

        const setTip = () => {
          const tip = tipRef.current;
          if (!tip) return;
          if (hovered === null) {
            tip.style.visibility = 'hidden';
            return;
          }
          const { pos, h } = towerTop(hovered);
          projected.set(pos.x, h, pos.z).applyMatrix4(city.matrixWorld).project(camera);
          const x = ((projected.x + 1) / 2) * mount.clientWidth;
          const y = ((1 - projected.y) / 2) * mount.clientHeight;
          const line = lineOf(hovered);
          const end = Math.min(data.total, line + data.bucket - 1);
          const label = data.bucket > 1 ? `Lines ${line}–${end}` : `Line ${line}`;
          const preview = data.previews?.[hovered] ?? '';
          tip.firstElementChild!.textContent = label;
          tip.lastElementChild!.textContent = preview || (data.kinds[hovered] === LINE_BLANK ? '(blank)' : '');
          tip.style.left = `${Math.min(Math.max(x, 120), mount.clientWidth - 120)}px`;
          tip.style.top = `${Math.max(y, 48)}px`;
          tip.style.visibility = 'visible';
        };

        const render = () => {
          frame = 0;
          azimuth += (targetAzimuth - azimuth) * (reduced ? 1 : 0.14);
          placeCamera();

          if (!dragging) {
            raycaster.setFromCamera(ndc, camera);
            const hit = raycaster.intersectObject(mesh)[0]?.instanceId ?? null;
            if (hit !== hovered) {
              hovered = hit;
              mount.style.cursor = hit === null ? 'grab' : 'pointer';
            }
          }
          if (hovered !== null) {
            const { pos, h } = towerTop(hovered);
            beacon.position.set(pos.x, 0, pos.z);
            beacon.scale.set(1, h + 0.4, 1);
            beaconMat.opacity = 0.95;
          } else {
            beaconMat.opacity = 0;
          }

          renderer.render(scene, camera);
          setTip();
          if (Math.abs(targetAzimuth - azimuth) > 0.0005) invalidate();
        };

        const invalidate = () => {
          if (!frame && !disposed) frame = requestAnimationFrame(render);
        };

        syncVisibleRef.current = () => {
          const v = visibleRef.current;
          const next: [number, number] | null = v
            ? [Math.floor((v.start - 1) / data.bucket), Math.min(count - 1, Math.floor((v.end - 1) / data.bucket))]
            : null;
          if (lastLit) {
            for (let i = lastLit[0]; i <= lastLit[1]; i++) mesh.setColorAt(i, base[i]);
          }
          if (next) {
            for (let i = next[0]; i <= next[1]; i++) mesh.setColorAt(i, tmp.copy(base[i]).lerp(lit, 0.45));
          }
          lastLit = next;
          if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
          invalidate();
        };

        const resize = () => {
          const w = mount.clientWidth;
          const h = mount.clientHeight;
          renderer.setSize(w, h, false);
          camera.aspect = w / Math.max(h, 1);
          camera.updateProjectionMatrix();
          invalidate();
        };

        const toNdc = (e: PointerEvent) => {
          const rect = mount.getBoundingClientRect();
          ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
        };
        const onDown = (e: PointerEvent) => {
          dragging = true;
          moved = 0;
          lastX = e.clientX;
          lastY = e.clientY;
          mount.setPointerCapture(e.pointerId);
        };
        const onMove = (e: PointerEvent) => {
          toNdc(e);
          if (dragging) {
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            moved += Math.abs(dx) + Math.abs(dy);
            lastX = e.clientX;
            lastY = e.clientY;
            targetAzimuth -= dx * 0.008;
            elevation = Math.min(1.35, Math.max(0.3, elevation + dy * 0.004));
          }
          invalidate();
        };
        const onUp = (e: PointerEvent) => {
          dragging = false;
          if (mount.hasPointerCapture(e.pointerId)) mount.releasePointerCapture(e.pointerId);
          if (moved > 6) return;
          toNdc(e);
          raycaster.setFromCamera(ndc, camera);
          const hit = raycaster.intersectObject(mesh)[0]?.instanceId;
          if (hit !== undefined) onPickRef.current(lineOf(hit));
        };
        const onCancel = (e: PointerEvent) => {
          dragging = false;
          if (mount.hasPointerCapture(e.pointerId)) mount.releasePointerCapture(e.pointerId);
          invalidate();
        };
        const onContextLost = (e: Event) => e.preventDefault();
        const onContextRestored = () => invalidate();
        const onLeave = () => {
          ndc.set(9, 9);
          hovered = null;
          invalidate();
        };

        const ro = new ResizeObserver(resize);
        ro.observe(mount);
        mount.addEventListener('pointerdown', onDown);
        mount.addEventListener('pointermove', onMove);
        mount.addEventListener('pointerup', onUp);
        mount.addEventListener('pointerleave', onLeave);
        mount.addEventListener('pointercancel', onCancel);
        renderer.domElement.addEventListener('webglcontextlost', onContextLost);
        renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

        resize();
        syncVisibleRef.current();
        setStatus('ready');

        cleanup = () => {
          cancelAnimationFrame(frame);
          ro.disconnect();
          mount.removeEventListener('pointerdown', onDown);
          mount.removeEventListener('pointermove', onMove);
          mount.removeEventListener('pointerup', onUp);
          mount.removeEventListener('pointerleave', onLeave);
          mount.removeEventListener('pointercancel', onCancel);
          renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
          renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
          syncVisibleRef.current = () => {};
          geo.dispose();
          beaconGeo.dispose();
          mat.dispose();
          beaconMat.dispose();
          grid.geometry.dispose();
          (grid.material as InstanceType<typeof THREE.Material>).dispose();
          mesh.dispose();
          renderer.forceContextLoss();
          renderer.dispose();
          renderer.domElement.remove();
        };
      })
      .catch(() => setStatus('failed'));

    return () => {
      disposed = true;
      cleanup();
    };
  }, [data]);

  return (
    <div ref={mountRef} className="skyline-stage relative h-full min-h-[220px] touch-pan-y select-none" style={{ cursor: 'grab' }}>
      {status !== 'ready' && (
        <div className="absolute inset-0 grid place-items-center px-4 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-400">
          {status === 'loading' ? 'Raising the skyline…' : '3D view unavailable on this device'}
        </div>
      )}
      <div ref={tipRef} className="galaxy-tooltip pointer-events-none absolute z-10" style={{ visibility: 'hidden' }}>
        <p className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[color:var(--vb-accent-2)]" />
        <p className="mt-1 max-w-[220px] truncate font-mono text-xs text-zinc-200" />
      </div>
    </div>
  );
}
