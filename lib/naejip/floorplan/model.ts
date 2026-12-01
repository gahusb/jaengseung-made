/**
 * 내집노트 3D 배치도 — 데이터 모양 (클라이언트·테스트 공용, 서버 저장 없음)
 *
 * 좌표 규칙
 * - 벽 끝점·가구 중심은 **도면 픽셀 좌표**(평면도 이미지 위 위치)로 둔다. 축척을 다시 맞춰도 벽은 그림 위에 그대로 남는다.
 * - 가구 크기·벽 두께·높이는 **실제 mm** 로 둔다. 축척을 다시 맞추면 가구는 실제 크기를 유지한 채 도면 위 크기만 바뀐다.
 * - 도면 1px = mmPerPx(calibration) mm. 3D 는 mm → m 로 바꿔 그린다.
 *
 * 평면도 이미지는 사용자가 올린 것만 쓴다(공개 출처 없음 · 다른 서비스 평면도 재사용 금지 — 인계본).
 * 이미지는 브라우저 안(IndexedDB)에만 저장하고 서버로 보내지 않는다.
 */

export const FLOORPLAN_VERSION = 1;

export interface Pt { x: number; y: number }

export interface Wall {
  id: string;
  a: Pt;
  b: Pt;
  thicknessMm: number;
}

export type FurnitureKind =
  | 'bed_queen' | 'bed_single' | 'sofa' | 'table' | 'desk' | 'wardrobe'
  | 'fridge' | 'washer' | 'tv_stand' | 'box';

export interface Furniture {
  id: string;
  kind: FurnitureKind;
  label: string;
  /** 도면 픽셀 좌표의 중심 */
  x: number;
  y: number;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  /** 시계 방향 각도(도) — 도면 화면 기준 */
  rotationDeg: number;
}

/** 두 점과 그 사이 실제 길이 → 축척 */
export interface Calibration { a: Pt; b: Pt; lengthMm: number }

export interface PlanImage {
  /** data:image/(png|jpeg|webp);base64,… — 브라우저 안에만 저장 */
  dataUrl: string;
  width: number;
  height: number;
}

export interface FloorPlan {
  version: typeof FLOORPLAN_VERSION;
  name: string;
  /** 도면 크기(픽셀). 이미지가 있으면 이미지 크기와 같다 */
  canvas: { width: number; height: number };
  image: PlanImage | null;
  calibration: Calibration | null;
  wallHeightMm: number;
  walls: Wall[];
  furniture: Furniture[];
  updatedAt: string;
}

/** 한국 아파트 천장고는 대개 2.3m 안팎 — 사용자가 바꾼다 */
export const DEFAULT_WALL_HEIGHT_MM = 2300;
export const DEFAULT_WALL_THICKNESS_MM = 150;

export const LIMITS = {
  walls: 600,
  furniture: 300,
  nameLength: 60,
  labelLength: 30,
  /** IndexedDB·파일 내보내기 모두 감당할 수 있는 이미지 문자열 상한 */
  imageDataUrlChars: 12_000_000,
  canvasPx: 10_000,
  lengthMm: 100_000,
  furnitureMm: 10_000,
  wallHeightMm: { min: 1_800, max: 6_000 },
  wallThicknessMm: { min: 30, max: 600 },
} as const;

/** 평면도 없이 시작할 때 쓰는 빈 도면: 1px = 10mm (12m × 9m) */
export const BLANK_CANVAS = { width: 1200, height: 900 } as const;
export const BLANK_CALIBRATION: Calibration = { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, lengthMm: 1000 };

export interface FurniturePreset {
  kind: FurnitureKind;
  label: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
}

/**
 * 가구 기본 크기 — 놓은 뒤 실제 가구 치수로 바꾸는 출발값일 뿐이다(화면에도 그렇게 안내한다).
 * 폭 = 도면 가로, 깊이 = 도면 세로(회전 0° 기준).
 */
export const FURNITURE_PRESETS: readonly FurniturePreset[] = [
  { kind: 'bed_queen', label: '침대 (퀸)', widthMm: 1500, depthMm: 2000, heightMm: 450 },
  { kind: 'bed_single', label: '침대 (슈퍼싱글)', widthMm: 1100, depthMm: 2000, heightMm: 450 },
  { kind: 'sofa', label: '소파 (3인)', widthMm: 2100, depthMm: 900, heightMm: 850 },
  { kind: 'table', label: '식탁 (4인)', widthMm: 1200, depthMm: 800, heightMm: 750 },
  { kind: 'desk', label: '책상', widthMm: 1200, depthMm: 600, heightMm: 730 },
  { kind: 'wardrobe', label: '옷장', widthMm: 1200, depthMm: 600, heightMm: 2100 },
  { kind: 'fridge', label: '냉장고 (양문형)', widthMm: 910, depthMm: 920, heightMm: 1790 },
  { kind: 'washer', label: '세탁기', widthMm: 700, depthMm: 760, heightMm: 1000 },
  { kind: 'tv_stand', label: 'TV장', widthMm: 1800, depthMm: 400, heightMm: 450 },
  { kind: 'box', label: '상자', widthMm: 1000, depthMm: 1000, heightMm: 1000 },
];

export const FURNITURE_KINDS: readonly FurnitureKind[] = FURNITURE_PRESETS.map((p) => p.kind);

export function newId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return c.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyPlan(now: Date = new Date()): FloorPlan {
  return {
    version: FLOORPLAN_VERSION,
    name: '우리 집',
    canvas: { ...BLANK_CANVAS },
    image: null,
    calibration: { ...BLANK_CALIBRATION, a: { ...BLANK_CALIBRATION.a }, b: { ...BLANK_CALIBRATION.b } },
    wallHeightMm: DEFAULT_WALL_HEIGHT_MM,
    walls: [],
    furniture: [],
    updatedAt: now.toISOString(),
  };
}

/** 평면도 이미지를 깔고 시작 — 축척은 사용자가 맞출 때까지 비어 있다 */
export function planFromImage(image: PlanImage, now: Date = new Date()): FloorPlan {
  return {
    ...emptyPlan(now),
    canvas: { width: image.width, height: image.height },
    image,
    calibration: null,
  };
}
