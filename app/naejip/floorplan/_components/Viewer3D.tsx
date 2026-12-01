'use client';
/**
 * 3D 보기 (three.js) — 도면의 벽·가구를 상자로 세운다. 단위 m, 도면 x → 3D x, 도면 y → 3D z.
 * three 는 이 화면에서만 동적으로 불러온다(다른 내집노트 화면 용량에 영향 없음).
 * 색은 디자인 시스템 토큰을 화면에서 읽어 쓴다(아래 숨긴 견본 → 계산된 색 → 캔버스로 RGB 변환).
 */
import { useEffect, useRef, useState } from 'react';
import type * as THREE_NS from 'three';
import type { OrbitControls as OrbitControlsType } from 'three/examples/jsm/controls/OrbitControls.js';
import { furnitureBox, planSizeM, wallBox } from '@/lib/naejip/floorplan/geometry';
import type { FloorPlan } from '@/lib/naejip/floorplan/model';

type Three = typeof THREE_NS;
export type CameraPreset = 'angle' | 'top';

interface Props {
  plan: FloorPlan;
  scale: number;
  showImage: boolean;
  lowWalls: boolean;
  camera: { preset: CameraPreset; n: number };
}

const TOKENS = ['paper', 'paper-2', 'surface', 'line', 'line-strong', 'navy', 'navy-2', 'line-on-navy', 'ink', 'on-navy'] as const;
type Token = (typeof TOKENS)[number];
const SWATCH_CLASS: Record<Token, string> = {
  paper: 'bg-paper', 'paper-2': 'bg-paper-2', surface: 'bg-surface', line: 'bg-line', 'line-strong': 'bg-line-strong',
  navy: 'bg-navy', 'navy-2': 'bg-navy-2', 'line-on-navy': 'bg-line-on-navy', ink: 'bg-ink', 'on-navy': 'bg-on-navy',
};

interface Ctx {
  THREE: Three;
  renderer: THREE_NS.WebGLRenderer;
  scene: THREE_NS.Scene;
  camera: THREE_NS.PerspectiveCamera;
  controls: OrbitControlsType;
  content: THREE_NS.Group;
  colors: Record<Token, THREE_NS.Color>;
  render: () => void;
}

/** CSS 색 문자열(어떤 색 공간이든) → sRGB 0..1 */
function cssToRgb(css: string): [number, number, number] {
  const c = document.createElement('canvas');
  c.width = 1;
  c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return [0.5, 0.5, 0.5];
  g.fillStyle = css;
  g.fillRect(0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data;
  return [d[0] / 255, d[1] / 255, d[2] / 255];
}

function disposeGroup(group: THREE_NS.Group) {
  group.traverse((o) => {
    const mesh = o as THREE_NS.Mesh;
    mesh.geometry?.dispose();
    const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const m of mats) {
      const tex = (m as THREE_NS.MeshBasicMaterial).map;
      tex?.dispose();
      m.dispose();
    }
  });
  group.clear();
}

function labelSprite(THREE: Three, text: string, colors: Ctx['colors']): THREE_NS.Sprite {
  const px = 48;
  const c = document.createElement('canvas');
  const g = c.getContext('2d')!;
  const font = `600 ${px}px "Pretendard Variable", Pretendard, system-ui, sans-serif`;
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + px;
  c.width = w;
  c.height = Math.round(px * 1.7);
  // 토큰에서 읽은 색을 캔버스 글자색으로 — 값을 직접 쓰지 않는다
  const css = (col: THREE_NS.Color) => col.getStyle(THREE.SRGBColorSpace);
  g.fillStyle = css(colors.surface);
  g.beginPath();
  g.roundRect(0, 0, c.width, c.height, 12);
  g.fill();
  g.font = font;
  g.fillStyle = css(colors.ink);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  const h = 0.28;
  sprite.scale.set((h * c.width) / c.height, h, 1);
  sprite.renderOrder = 10;
  return sprite;
}

export default function Viewer3D({ plan, scale, showImage, lowWalls, camera }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const swatchRef = useRef<HTMLDivElement>(null);
  const ctxRef = useRef<Ctx | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  // 한 번만: 렌더러·카메라·조작
  useEffect(() => {
    let disposed = false;
    let ro: ResizeObserver | null = null;
    (async () => {
      try {
        const THREE = await import('three');
        const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js');
        const host = hostRef.current;
        if (disposed || !host) return;

        const colors = {} as Record<Token, THREE_NS.Color>;
        for (const t of TOKENS) {
          const el = swatchRef.current?.querySelector<HTMLElement>(`[data-token="${t}"]`);
          const [r, g, b] = cssToRgb(el ? getComputedStyle(el).backgroundColor : 'gray');
          colors[t] = new THREE.Color().setRGB(r, g, b, THREE.SRGBColorSpace);
        }

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        host.appendChild(renderer.domElement);
        renderer.domElement.style.display = 'block';

        const scene = new THREE.Scene();
        scene.background = colors.paper.clone();
        scene.add(new THREE.HemisphereLight(colors.surface, colors['line-strong'], 2.2));
        const sun = new THREE.DirectionalLight(colors.surface, 1.6);
        sun.position.set(-6, 12, 8);
        scene.add(sun);

        const cam = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
        const controls = new OrbitControls(cam, renderer.domElement);
        controls.maxPolarAngle = Math.PI / 2 - 0.02; // 바닥 아래로 못 내려간다
        controls.screenSpacePanning = true;

        const content = new THREE.Group();
        scene.add(content);

        const render = () => renderer.render(scene, cam);
        controls.addEventListener('change', render);

        const resize = () => {
          const w = host.clientWidth || 1;
          const h = host.clientHeight || 1;
          renderer.setSize(w, h, false);
          renderer.domElement.style.width = '100%';
          renderer.domElement.style.height = '100%';
          cam.aspect = w / h;
          cam.updateProjectionMatrix();
          render();
        };
        ro = new ResizeObserver(resize);
        ro.observe(host);

        ctxRef.current = { THREE, renderer, scene, camera: cam, controls, content, colors, render };
        resize();
        setReady(true);
      } catch {
        if (!disposed) setFailed(true);
      }
    })();
    return () => {
      disposed = true;
      ro?.disconnect();
      const ctx = ctxRef.current;
      if (ctx) {
        disposeGroup(ctx.content);
        ctx.controls.dispose();
        ctx.renderer.dispose();
        ctx.renderer.domElement.remove();
        ctxRef.current = null;
      }
    };
  }, []);

  // 도면이 바뀔 때마다 내용 다시 세우기 (상자 수백 개 수준이라 통째로 다시 만든다)
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ready || !ctx) return;
    const { THREE, content, colors } = ctx;
    disposeGroup(content);

    const size = planSizeM(plan, scale);
    const floorGeo = new THREE.PlaneGeometry(size.width, size.depth);
    let floorMat: THREE_NS.Material;
    if (plan.image && showImage) {
      const tex = new THREE.TextureLoader().load(plan.image.dataUrl, () => ctx.render());
      tex.colorSpace = THREE.SRGBColorSpace;
      floorMat = new THREE.MeshBasicMaterial({ map: tex });
    } else {
      floorMat = new THREE.MeshStandardMaterial({ color: colors['paper-2'], roughness: 1 });
    }
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(size.width / 2, 0, size.depth / 2);
    content.add(floor);

    const wallHeight = lowWalls ? Math.min(1000, plan.wallHeightMm) : plan.wallHeightMm;
    const wallMat = new THREE.MeshStandardMaterial({ color: colors.surface, roughness: 0.9 });
    const wallEdge = new THREE.LineBasicMaterial({ color: colors['line-strong'] });
    for (const w of plan.walls) {
      const b = wallBox(w, scale, wallHeight);
      const geo = new THREE.BoxGeometry(b.length, b.height, b.thickness);
      const mesh = new THREE.Mesh(geo, wallMat);
      mesh.position.set(b.cx, b.height / 2, b.cz);
      mesh.rotation.y = b.rotY;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), wallEdge));
      content.add(mesh);
    }

    const furnMat = new THREE.MeshStandardMaterial({ color: colors['navy-2'], roughness: 0.7 });
    const furnEdge = new THREE.LineBasicMaterial({ color: colors['line-on-navy'] });
    for (const f of plan.furniture) {
      const b = furnitureBox(f, scale);
      const geo = new THREE.BoxGeometry(b.width, b.height, b.depth);
      const mesh = new THREE.Mesh(geo, furnMat);
      mesh.position.set(b.cx, b.height / 2, b.cz);
      mesh.rotation.y = b.rotY;
      mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), furnEdge));
      content.add(mesh);
      if (f.label) {
        const s = labelSprite(THREE, f.label, colors);
        s.position.set(b.cx, b.height + 0.25, b.cz);
        content.add(s);
      }
    }
    ctx.render();
  }, [ready, plan, scale, showImage, lowWalls]);

  // 카메라 위치 (처음 · 버튼)
  const sizeKey = `${plan.canvas.width}x${plan.canvas.height}:${scale}`;
  useEffect(() => {
    const ctx = ctxRef.current;
    if (!ready || !ctx) return;
    const size = planSizeM(plan, scale);
    const cx = size.width / 2;
    const cz = size.depth / 2;
    const span = Math.max(size.width, size.depth, 3);
    ctx.controls.target.set(cx, 0, cz);
    if (camera.preset === 'top') {
      ctx.camera.position.set(cx, span * 1.25, cz + 0.001);
    } else {
      ctx.camera.position.set(cx - span * 0.35, span * 0.75, cz + span * 0.85);
    }
    ctx.controls.update();
    ctx.render();
  }, [ready, camera, sizeKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="relative h-full w-full">
      <div ref={hostRef} className="h-full w-full touch-none" aria-label="3D 배치도 보기 — 끌어서 돌리고, 휠이나 두 손가락으로 확대합니다" role="img" />
      <div ref={swatchRef} aria-hidden="true" className="hidden">
        {TOKENS.map((t) => <span key={t} data-token={t} className={SWATCH_CLASS[t]} />)}
      </div>
      {!ready && !failed && (
        <p className="absolute inset-0 flex items-center justify-center text-body-sm text-ink-3">3D 화면을 준비하고 있습니다</p>
      )}
      {failed && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <div className="notice notice-warn max-w-prose">
            <p className="text-body-sm">이 브라우저에서는 3D 화면을 열 수 없습니다. 최신 크롬·엣지·사파리에서 다시 열어 주세요. 도면 편집은 그대로 쓸 수 있습니다.</p>
          </div>
        </div>
      )}
    </div>
  );
}
