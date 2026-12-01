/** 내집노트 3D 배치도 — 축척 · 끌어붙이기 · 길이 표기 · 3D 배치 계산 (순수 함수) */
import type { Calibration, FloorPlan, Furniture, Pt, Wall } from './model';
import { LIMITS } from './model';

export function dist(a: Pt, b: Pt): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** 도면 1px 이 실제 몇 mm 인가. 두 점이 겹치거나 길이가 틀리면 null(축척 없음) */
export function mmPerPx(cal: Calibration | null): number | null {
  if (!cal) return null;
  const d = dist(cal.a, cal.b);
  if (!(d >= 1) || !(cal.lengthMm > 0) || !Number.isFinite(cal.lengthMm)) return null;
  return cal.lengthMm / d;
}

export function wallLengthMm(w: Wall, scale: number): number {
  return dist(w.a, w.b) * scale;
}

/**
 * 길이 입력 해석 — 숫자만 쓰면 mm. 「3.25m」「325cm」「3,250mm」도 받는다.
 * 0 이하·너무 긴 값·알 수 없는 단위는 null.
 */
export function parseLengthMm(input: string): number | null {
  const s = input.trim().toLowerCase().replace(/,/g, '').replace(/\s+/g, '');
  const m = /^(\d+(?:\.\d+)?|\.\d+)(mm|cm|m|미터|센티|밀리)?$/.exec(s);
  if (!m) return null;
  const n = Number(m[1]);
  const unit = m[2] ?? 'mm';
  const factor = unit === 'm' || unit === '미터' ? 1000 : unit === 'cm' || unit === '센티' ? 10 : 1;
  const mm = Math.round(n * factor);
  if (!(mm > 0) || mm > LIMITS.lengthMm) return null;
  return mm;
}

/** 화면 표기 — 1m 이상은 「3.25 m」, 그 아래는 「850 mm」 */
export function formatLength(mm: number): string {
  if (!Number.isFinite(mm)) return '-';
  const r = Math.round(mm);
  if (Math.abs(r) >= 1000) {
    const m = r / 1000;
    return `${m.toFixed(2).replace(/\.?0+$/, '')} m`;
  }
  return `${r.toLocaleString('ko-KR')} mm`;
}

export type SnapKind = 'endpoint' | 'axis' | null;

/**
 * 벽 그릴 때 점 끌어붙이기.
 * 1) 기존 벽 끝점이 tolerance 안이면 그 끝점으로(벽이 이어진다)
 * 2) 시작점이 있고 각도가 수평·수직에서 axisDeg 안이면 그 축으로 맞춘다(기울어진 벽 방지)
 * tolerance 는 도면 픽셀 단위 — 호출하는 쪽이 화면 확대율로 바꿔 넘긴다.
 */
export function snapPoint(
  p: Pt,
  opts: { from?: Pt | null; endpoints?: Pt[]; tolerance: number; axisDeg?: number; axis?: boolean },
): { pt: Pt; snapped: SnapKind } {
  const { from = null, endpoints = [], tolerance, axisDeg = 6, axis = true } = opts;

  let best: Pt | null = null;
  let bestD = tolerance;
  for (const e of endpoints) {
    if (from && e.x === from.x && e.y === from.y) continue;
    const d = dist(p, e);
    if (d <= bestD) { best = e; bestD = d; }
  }
  if (best) return { pt: { x: best.x, y: best.y }, snapped: 'endpoint' };

  if (from && axis) {
    const dx = p.x - from.x;
    const dy = p.y - from.y;
    if (dx !== 0 || dy !== 0) {
      const deg = Math.abs((Math.atan2(dy, dx) * 180) / Math.PI); // 0..180
      const fromHorizontal = Math.min(deg, 180 - deg);
      const fromVertical = Math.abs(90 - deg);
      if (fromHorizontal <= axisDeg) return { pt: { x: p.x, y: from.y }, snapped: 'axis' };
      if (fromVertical <= axisDeg) return { pt: { x: from.x, y: p.y }, snapped: 'axis' };
    }
  }
  return { pt: { x: p.x, y: p.y }, snapped: null };
}

/** 모든 벽 끝점 (중복 제거) — 끌어붙이기 후보 */
export function wallEndpoints(walls: Wall[]): Pt[] {
  const seen = new Set<string>();
  const out: Pt[] = [];
  for (const w of walls) {
    for (const p of [w.a, w.b]) {
      const k = `${p.x},${p.y}`;
      if (!seen.has(k)) { seen.add(k); out.push(p); }
    }
  }
  return out;
}

/**
 * 끝점 하나를 옮기면 그 점에 붙어 있던 다른 벽 끝점도 같이 옮긴다(이어진 벽이 끊어지지 않게).
 * 붙어 있다 = 거리 0.5px 안.
 */
export function moveJoint(walls: Wall[], from: Pt, to: Pt): Wall[] {
  const near = (p: Pt) => dist(p, from) <= 0.5;
  return walls.map((w) => {
    const a = near(w.a) ? { ...to } : w.a;
    const b = near(w.b) ? { ...to } : w.b;
    return a === w.a && b === w.b ? w : { ...w, a, b };
  });
}

/** 길이가 거의 0 인 벽(같은 점 두 번 클릭)은 만들지 않는다 */
export function isDegenerateWall(a: Pt, b: Pt, scale: number | null): boolean {
  const d = dist(a, b);
  if (scale) return d * scale < 50; // 5cm 미만
  return d < 2;
}

/** 가구의 도면 위 크기(px) */
export function furnitureSizePx(f: Furniture, scale: number): { w: number; h: number } {
  return { w: f.widthMm / scale, h: f.depthMm / scale };
}

/** 회전한 가구의 네 꼭짓점(도면 px) — 화면 밖으로 나갔는지 등 판단용 */
export function furnitureCorners(f: Furniture, scale: number): Pt[] {
  const { w, h } = furnitureSizePx(f, scale);
  const r = (f.rotationDeg * Math.PI) / 180;
  const cos = Math.cos(r);
  const sin = Math.sin(r);
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]].map(([dx, dy]) => ({
    x: f.x + dx * cos - dy * sin,
    y: f.y + dx * sin + dy * cos,
  }));
}

export function normalizeDeg(deg: number): number {
  const r = ((deg % 360) + 360) % 360;
  return Math.round(r * 100) / 100;
}

export function clampPt(p: Pt, canvas: { width: number; height: number }): Pt {
  return {
    x: Math.min(Math.max(p.x, 0), canvas.width),
    y: Math.min(Math.max(p.y, 0), canvas.height),
  };
}

/** 3D 에 놓을 값(m 단위). 도면 x → 3D x, 도면 y → 3D z. 각도는 y 축 회전(rad) */
export interface WallBox { cx: number; cz: number; length: number; thickness: number; height: number; rotY: number }
export interface FurnitureBox { cx: number; cz: number; width: number; depth: number; height: number; rotY: number }

/**
 * 벽 상자 — 모서리에서 두 벽이 빈틈 없이 만나도록 길이를 두께만큼(양 끝 반씩) 늘린다.
 */
export function wallBox(w: Wall, scale: number, heightMm: number): WallBox {
  const ax = (w.a.x * scale) / 1000;
  const az = (w.a.y * scale) / 1000;
  const bx = (w.b.x * scale) / 1000;
  const bz = (w.b.y * scale) / 1000;
  const thickness = w.thicknessMm / 1000;
  return {
    cx: (ax + bx) / 2,
    cz: (az + bz) / 2,
    length: Math.hypot(bx - ax, bz - az) + thickness,
    thickness,
    height: heightMm / 1000,
    rotY: -Math.atan2(bz - az, bx - ax),
  };
}

export function furnitureBox(f: Furniture, scale: number): FurnitureBox {
  return {
    cx: (f.x * scale) / 1000,
    cz: (f.y * scale) / 1000,
    width: f.widthMm / 1000,
    depth: f.depthMm / 1000,
    height: f.heightMm / 1000,
    rotY: -(f.rotationDeg * Math.PI) / 180,
  };
}

/** 도면 전체 실제 크기(m) — 3D 바닥·카메라 거리 */
export function planSizeM(plan: FloorPlan, scale: number): { width: number; depth: number } {
  return { width: (plan.canvas.width * scale) / 1000, depth: (plan.canvas.height * scale) / 1000 };
}

/**
 * 「다음에 할 일」 — 도면이 없으면 'image'(평면도 올리기), 축척이 없으면 벽·가구·3D 를 만들 수 없다.
 */
export type PlanStep = 'image' | 'calibrate' | 'walls' | 'furniture' | 'view';

export function nextStep(plan: FloorPlan | null): PlanStep {
  if (!plan) return 'image';
  if (!mmPerPx(plan.calibration)) return 'calibrate';
  if (plan.walls.length === 0) return 'walls';
  if (plan.furniture.length === 0) return 'furniture';
  return 'view';
}
