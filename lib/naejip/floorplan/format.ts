/**
 * 내집노트 3D 배치도 — 저장 형식 검사.
 * 브라우저 저장소(IndexedDB)에서 읽은 값과 「파일에서 불러오기」로 들어온 값은 둘 다 믿지 않고 여기서 다시 검사한다.
 * 틀린 칸이 하나라도 있으면 통째로 거절한다(반쯤 깨진 도면을 그리지 않게).
 */
import {
  FLOORPLAN_VERSION, FURNITURE_KINDS, LIMITS,
  type Calibration, type FloorPlan, type Furniture, type FurnitureKind, type PlanImage, type Pt, type Wall,
} from './model';

export type ParseResult = { ok: true; plan: FloorPlan } | { ok: false; error: string };

class Invalid extends Error {}

function fail(msg: string): never {
  throw new Invalid(msg);
}

function obj(v: unknown, where: string): Record<string, unknown> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) fail(`${where} 형식이 아닙니다`);
  return v as Record<string, unknown>;
}

function num(v: unknown, where: string, min: number, max: number): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max) fail(`${where} 값이 범위를 벗어났습니다`);
  return v;
}

function str(v: unknown, where: string, maxLen: number): string {
  if (typeof v !== 'string') fail(`${where} 형식이 아닙니다`);
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (s.length > maxLen) fail(`${where} 이(가) 너무 깁니다`);
  return s;
}

function id(v: unknown, where: string): string {
  const s = str(v, where, 64);
  if (!/^[\w-]{1,64}$/.test(s)) fail(`${where} 형식이 아닙니다`);
  return s;
}

function pt(v: unknown, where: string, max: number): Pt {
  const o = obj(v, where);
  return { x: num(o.x, `${where}.x`, -max, max * 2), y: num(o.y, `${where}.y`, -max, max * 2) };
}

const IMAGE_PREFIX = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

function image(v: unknown): PlanImage | null {
  if (v === null || v === undefined) return null;
  const o = obj(v, '평면도 이미지');
  if (typeof o.dataUrl !== 'string' || o.dataUrl.length > LIMITS.imageDataUrlChars || !IMAGE_PREFIX.test(o.dataUrl)) {
    fail('평면도 이미지는 PNG·JPEG·WebP 만 받습니다');
  }
  return {
    dataUrl: o.dataUrl,
    width: num(o.width, '이미지 가로', 1, LIMITS.canvasPx),
    height: num(o.height, '이미지 세로', 1, LIMITS.canvasPx),
  };
}

function calibration(v: unknown, max: number): Calibration | null {
  if (v === null || v === undefined) return null;
  const o = obj(v, '축척');
  return {
    a: pt(o.a, '축척 시작점', max),
    b: pt(o.b, '축척 끝점', max),
    lengthMm: num(o.lengthMm, '축척 길이', 1, LIMITS.lengthMm),
  };
}

function wall(v: unknown, i: number, max: number): Wall {
  const o = obj(v, `벽 ${i + 1}`);
  return {
    id: id(o.id, `벽 ${i + 1} id`),
    a: pt(o.a, `벽 ${i + 1} 시작점`, max),
    b: pt(o.b, `벽 ${i + 1} 끝점`, max),
    thicknessMm: num(o.thicknessMm, `벽 ${i + 1} 두께`, LIMITS.wallThicknessMm.min, LIMITS.wallThicknessMm.max),
  };
}

function furniture(v: unknown, i: number, max: number): Furniture {
  const o = obj(v, `가구 ${i + 1}`);
  if (typeof o.kind !== 'string' || !FURNITURE_KINDS.includes(o.kind as FurnitureKind)) fail(`가구 ${i + 1} 종류를 알 수 없습니다`);
  return {
    id: id(o.id, `가구 ${i + 1} id`),
    kind: o.kind as FurnitureKind,
    label: str(o.label, `가구 ${i + 1} 이름`, LIMITS.labelLength),
    x: num(o.x, `가구 ${i + 1} 위치`, -max, max * 2),
    y: num(o.y, `가구 ${i + 1} 위치`, -max, max * 2),
    widthMm: num(o.widthMm, `가구 ${i + 1} 폭`, 10, LIMITS.furnitureMm),
    depthMm: num(o.depthMm, `가구 ${i + 1} 깊이`, 10, LIMITS.furnitureMm),
    heightMm: num(o.heightMm, `가구 ${i + 1} 높이`, 10, LIMITS.furnitureMm),
    rotationDeg: num(o.rotationDeg, `가구 ${i + 1} 각도`, -3600, 3600),
  };
}

export function parsePlan(raw: unknown): ParseResult {
  try {
    const o = obj(raw, '배치도');
    if (o.version !== FLOORPLAN_VERSION) fail('지원하지 않는 배치도 버전입니다');
    const c = obj(o.canvas, '도면 크기');
    const canvas = {
      width: num(c.width, '도면 가로', 1, LIMITS.canvasPx),
      height: num(c.height, '도면 세로', 1, LIMITS.canvasPx),
    };
    const max = Math.max(canvas.width, canvas.height);
    const img = image(o.image);
    if (img && (img.width !== canvas.width || img.height !== canvas.height)) fail('이미지 크기와 도면 크기가 다릅니다');

    if (!Array.isArray(o.walls)) fail('벽 목록 형식이 아닙니다');
    if (o.walls.length > LIMITS.walls) fail(`벽은 ${LIMITS.walls}개까지입니다`);
    if (!Array.isArray(o.furniture)) fail('가구 목록 형식이 아닙니다');
    if (o.furniture.length > LIMITS.furniture) fail(`가구는 ${LIMITS.furniture}개까지입니다`);

    const walls = o.walls.map((w, i) => wall(w, i, max));
    const items = o.furniture.map((f, i) => furniture(f, i, max));
    const ids = new Set<string>();
    for (const x of [...walls, ...items]) {
      if (ids.has(x.id)) fail('같은 id 가 두 번 나옵니다');
      ids.add(x.id);
    }

    const updatedAt = typeof o.updatedAt === 'string' && !Number.isNaN(Date.parse(o.updatedAt))
      ? new Date(o.updatedAt).toISOString()
      : new Date(0).toISOString();

    return {
      ok: true,
      plan: {
        version: FLOORPLAN_VERSION,
        name: str(o.name ?? '', '이름', LIMITS.nameLength) || '우리 집',
        canvas,
        image: img,
        calibration: calibration(o.calibration, max),
        wallHeightMm: num(o.wallHeightMm, '천장 높이', LIMITS.wallHeightMm.min, LIMITS.wallHeightMm.max),
        walls,
        furniture: items,
        updatedAt,
      },
    };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: e.message };
    return { ok: false, error: '배치도를 읽지 못했습니다' };
  }
}

/** 파일 내보내기 — 불러오기(parsePlan)로 그대로 되돌아오는 JSON */
export function serializePlan(plan: FloorPlan): string {
  return JSON.stringify(plan);
}

/** 내보낼 파일 이름 — 「우리 집-배치도-2026-12-02.json」 (파일 이름에 못 쓰는 글자는 뺀다) */
export function exportFileName(plan: FloorPlan, today: string): string {
  const base = plan.name.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(0, 40) || '배치도';
  return `${base}-배치도-${today}.json`;
}
