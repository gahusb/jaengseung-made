// 내집노트 3D 배치도 — 순수 함수 (DoD Stage 5 · S5-10~S5-12)
import { describe, expect, it } from 'vitest';
import {
  dist, formatLength, furnitureBox, furnitureCorners, isDegenerateWall, mmPerPx, moveJoint, nextStep,
  parseLengthMm, snapPoint, wallBox, wallEndpoints, wallLengthMm,
} from './geometry';
import { exportFileName, parsePlan, serializePlan } from './format';
import { BLANK_CALIBRATION, emptyPlan, planFromImage, type FloorPlan, type Wall } from './model';

const TINY_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

function wall(id: string, ax: number, ay: number, bx: number, by: number): Wall {
  return { id, a: { x: ax, y: ay }, b: { x: bx, y: by }, thicknessMm: 150 };
}

describe('S5-10 축척 — 치수 하나로 도면 전체 축척', () => {
  it('두 점 사이 400px 가 실제 3,600mm 면 1px = 9mm, 벽 길이도 그 축척으로 잰다', () => {
    const cal = { a: { x: 100, y: 50 }, b: { x: 500, y: 50 }, lengthMm: 3600 };
    expect(mmPerPx(cal)).toBe(9);
    expect(wallLengthMm(wall('w', 0, 0, 0, 300), 9)).toBe(2700);
  });

  it('두 점이 겹치거나 길이가 0 이하이면 축척 없음', () => {
    expect(mmPerPx(null)).toBeNull();
    expect(mmPerPx({ a: { x: 1, y: 1 }, b: { x: 1, y: 1 }, lengthMm: 1000 })).toBeNull();
    expect(mmPerPx({ a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, lengthMm: 0 })).toBeNull();
    expect(mmPerPx({ a: { x: 0, y: 0 }, b: { x: 10, y: 0 }, lengthMm: Number.NaN })).toBeNull();
  });

  it('빈 도면은 1px = 10mm', () => {
    expect(mmPerPx(BLANK_CALIBRATION)).toBe(10);
    expect(mmPerPx(emptyPlan().calibration)).toBe(10);
  });

  it('길이 입력: 숫자만 = mm, m·cm·쉼표 허용, 이상한 값은 거절', () => {
    expect(parseLengthMm('3600')).toBe(3600);
    expect(parseLengthMm('3,600')).toBe(3600);
    expect(parseLengthMm('3.6m')).toBe(3600);
    expect(parseLengthMm(' 360 cm ')).toBe(3600);
    expect(parseLengthMm('3600mm')).toBe(3600);
    expect(parseLengthMm('.5m')).toBe(500);
    expect(parseLengthMm('0')).toBeNull();
    expect(parseLengthMm('-3')).toBeNull();
    expect(parseLengthMm('3.6ft')).toBeNull();
    expect(parseLengthMm('')).toBeNull();
    expect(parseLengthMm('200m')).toBeNull(); // 100m 상한
  });

  it('길이 표기: 1m 이상은 m, 그 아래는 mm', () => {
    expect(formatLength(3600)).toBe('3.6 m');
    expect(formatLength(3000)).toBe('3 m');
    expect(formatLength(3256)).toBe('3.26 m');
    expect(formatLength(850)).toBe('850 mm');
  });
});

describe('S5-11 벽 그리기 — 끌어붙이기 · 이어진 끝점', () => {
  it('기존 끝점이 가까우면 그 점으로 붙는다(축 맞춤보다 먼저)', () => {
    const r = snapPoint({ x: 203, y: 98 }, { from: { x: 0, y: 100 }, endpoints: [{ x: 200, y: 100 }], tolerance: 8 });
    expect(r).toEqual({ pt: { x: 200, y: 100 }, snapped: 'endpoint' });
  });

  it('시작점 자신에는 붙지 않는다', () => {
    const r = snapPoint({ x: 2, y: 2 }, { from: { x: 0, y: 0 }, endpoints: [{ x: 0, y: 0 }], tolerance: 8 });
    expect(r.snapped).not.toBe('endpoint');
  });

  it('수평·수직에 가까우면 축에 맞추고, 대각선은 그대로 둔다', () => {
    expect(snapPoint({ x: 300, y: 110 }, { from: { x: 0, y: 100 }, tolerance: 4 })).toEqual({ pt: { x: 300, y: 100 }, snapped: 'axis' });
    expect(snapPoint({ x: 8, y: -300 }, { from: { x: 0, y: 0 }, tolerance: 4 })).toEqual({ pt: { x: 0, y: -300 }, snapped: 'axis' });
    expect(snapPoint({ x: -300, y: 10 }, { from: { x: 0, y: 0 }, tolerance: 4 }).pt).toEqual({ x: -300, y: 0 });
    expect(snapPoint({ x: 100, y: 100 }, { from: { x: 0, y: 0 }, tolerance: 4 })).toEqual({ pt: { x: 100, y: 100 }, snapped: null });
  });

  it('축 맞춤을 끄면(Shift) 그대로 둔다', () => {
    expect(snapPoint({ x: 300, y: 110 }, { from: { x: 0, y: 100 }, tolerance: 4, axis: false }).snapped).toBeNull();
  });

  it('끝점 목록은 중복 없이', () => {
    const walls = [wall('a', 0, 0, 100, 0), wall('b', 100, 0, 100, 100)];
    expect(wallEndpoints(walls)).toHaveLength(3);
  });

  it('끝점을 옮기면 이어진 벽도 같이 움직이고, 떨어진 벽은 그대로', () => {
    const walls = [wall('a', 0, 0, 100, 0), wall('b', 100, 0, 100, 100), wall('c', 300, 300, 400, 300)];
    const moved = moveJoint(walls, { x: 100, y: 0 }, { x: 120, y: 10 });
    expect(moved[0].b).toEqual({ x: 120, y: 10 });
    expect(moved[1].a).toEqual({ x: 120, y: 10 });
    expect(moved[2]).toBe(walls[2]);
  });

  it('같은 점 두 번 클릭(5cm 미만) 벽은 만들지 않는다', () => {
    expect(isDegenerateWall({ x: 0, y: 0 }, { x: 4, y: 0 }, 10)).toBe(true);
    expect(isDegenerateWall({ x: 0, y: 0 }, { x: 6, y: 0 }, 10)).toBe(false);
    expect(isDegenerateWall({ x: 0, y: 0 }, { x: 1, y: 0 }, null)).toBe(true);
  });
});

describe('S5-11 3D 배치 계산', () => {
  it('벽 상자: 도면 y → 3D z, 모서리가 맞물리게 두께만큼 길다', () => {
    const b = wallBox(wall('w', 0, 0, 400, 0), 10, 2300);
    expect(b.cx).toBeCloseTo(2);
    expect(b.cz).toBeCloseTo(0);
    expect(b.length).toBeCloseTo(4.15);
    expect(b.height).toBeCloseTo(2.3);
    expect(b.rotY).toBeCloseTo(0);
    const v = wallBox(wall('v', 0, 0, 0, 300), 10, 2300);
    expect(Math.abs(v.rotY)).toBeCloseTo(Math.PI / 2);
    expect(v.cz).toBeCloseTo(1.5);
  });

  it('가구 상자: 실제 mm 크기 그대로, 축척이 바뀌어도 크기는 같고 위치만 바뀐다', () => {
    const f = { id: 'f', kind: 'bed_queen' as const, label: '침대', x: 100, y: 200, widthMm: 1500, depthMm: 2000, heightMm: 450, rotationDeg: 90 };
    const a = furnitureBox(f, 10);
    const b = furnitureBox(f, 20);
    expect(a.width).toBe(1.5);
    expect(b.width).toBe(1.5);
    expect(a.cx).toBeCloseTo(1);
    expect(b.cx).toBeCloseTo(2);
    expect(a.rotY).toBeCloseTo(-Math.PI / 2);
  });

  it('90° 돌린 가구의 꼭짓점은 폭·깊이가 바뀐 자리', () => {
    const f = { id: 'f', kind: 'box' as const, label: '상자', x: 0, y: 0, widthMm: 200, depthMm: 100, heightMm: 100, rotationDeg: 90 };
    const xs = furnitureCorners(f, 10).map((p) => Math.round(p.x));
    const ys = furnitureCorners(f, 10).map((p) => Math.round(p.y));
    expect(Math.max(...xs) - Math.min(...xs)).toBe(10);
    expect(Math.max(...ys) - Math.min(...ys)).toBe(20);
  });
});

describe('다음에 할 일', () => {
  it('도면 없음 → 평면도, 축척 없음 → 축척, 벽 없음 → 벽, 가구 없음 → 가구, 다 있으면 3D', () => {
    expect(nextStep(null)).toBe('image');
    const img = planFromImage({ dataUrl: TINY_PNG, width: 800, height: 600 });
    expect(nextStep(img)).toBe('calibrate');
    const blank = emptyPlan();
    expect(nextStep(blank)).toBe('walls');
    const withWall = { ...blank, walls: [wall('w', 0, 0, 100, 0)] };
    expect(nextStep(withWall)).toBe('furniture');
    expect(nextStep({ ...withWall, furniture: [{ id: 'f', kind: 'box', label: '상자', x: 1, y: 1, widthMm: 100, depthMm: 100, heightMm: 100, rotationDeg: 0 }] })).toBe('view');
  });
});

describe('S5-12 브라우저 저장 형식 — 읽은 값은 다시 검사', () => {
  function sample(): FloorPlan {
    const p = planFromImage({ dataUrl: TINY_PNG, width: 800, height: 600 }, new Date('2026-12-02T00:00:00Z'));
    p.calibration = { a: { x: 0, y: 0 }, b: { x: 400, y: 0 }, lengthMm: 3600 };
    p.walls = [wall('w1', 0, 0, 400, 0), wall('w2', 400, 0, 400, 300)];
    p.furniture = [{ id: 'f1', kind: 'sofa', label: '소파', x: 200, y: 150, widthMm: 2100, depthMm: 900, heightMm: 850, rotationDeg: 0 }];
    return p;
  }

  it('내보낸 JSON 을 불러오면 그대로 돌아온다', () => {
    const p = sample();
    const r = parsePlan(JSON.parse(serializePlan(p)));
    expect(r).toEqual({ ok: true, plan: p });
  });

  it('지원하지 않는 버전·형식이 아닌 값은 거절', () => {
    expect(parsePlan(null).ok).toBe(false);
    expect(parsePlan([]).ok).toBe(false);
    expect(parsePlan({ ...sample(), version: 2 }).ok).toBe(false);
  });

  it('이미지는 PNG·JPEG·WebP data URL 만 (SVG·외부 주소 거절)', () => {
    const p = sample();
    for (const dataUrl of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://example.com/plan.png', 'data:text/html;base64,PGI+']) {
      const r = parsePlan({ ...p, image: { ...p.image!, dataUrl } });
      expect(r.ok).toBe(false);
    }
  });

  it('이미지 크기와 도면 크기가 다르면 거절', () => {
    const p = sample();
    expect(parsePlan({ ...p, canvas: { width: 801, height: 600 } }).ok).toBe(false);
  });

  it('숫자가 아닌 값·범위 밖 값·모르는 가구 종류·같은 id 는 하나라도 있으면 통째로 거절', () => {
    const p = sample();
    expect(parsePlan({ ...p, walls: [{ ...p.walls[0], thicknessMm: 'thick' }] }).ok).toBe(false);
    expect(parsePlan({ ...p, walls: [{ ...p.walls[0], thicknessMm: 5 }] }).ok).toBe(false);
    expect(parsePlan({ ...p, wallHeightMm: 100 }).ok).toBe(false);
    expect(parsePlan({ ...p, furniture: [{ ...p.furniture[0], kind: 'piano' }] }).ok).toBe(false);
    expect(parsePlan({ ...p, furniture: [{ ...p.furniture[0], widthMm: Infinity }] }).ok).toBe(false);
    expect(parsePlan({ ...p, furniture: [{ ...p.furniture[0], id: 'w1' }] }).ok).toBe(false);
    expect(parsePlan({ ...p, walls: [{ ...p.walls[0], id: '<script>' }] }).ok).toBe(false);
  });

  it('이름의 제어 문자는 지우고 너무 긴 이름은 거절', () => {
    const p = sample();
    const r = parsePlan({ ...p, furniture: [{ ...p.furniture[0], label: '소\u0007파' }] });
    expect(r.ok && r.plan.furniture[0].label).toBe('소파');
    expect(parsePlan({ ...p, name: '가'.repeat(61) }).ok).toBe(false);
  });

  it('개수 상한', () => {
    const p = sample();
    const many = Array.from({ length: 601 }, (_, i) => wall(`w${i}`, 0, 0, 10, 0));
    expect(parsePlan({ ...p, walls: many }).ok).toBe(false);
  });

  it('내보낼 파일 이름에서 경로·예약 문자를 뺀다', () => {
    const p = { ...sample(), name: '../우리:집*' };
    expect(exportFileName(p, '2026-12-02')).toBe('..우리집-배치도-2026-12-02.json');
    expect(exportFileName({ ...p, name: '///' }, '2026-12-02')).toBe('배치도-배치도-2026-12-02.json');
  });

  it('거리 계산', () => {
    expect(dist({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});
