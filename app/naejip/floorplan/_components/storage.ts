'use client';
/**
 * 배치도 브라우저 저장 — IndexedDB 한 칸('current'). 서버로 보내지 않는다.
 * 사생활 보호 창·저장 공간 차단에서는 열리지 않을 수 있어 모든 호출이 실패를 돌려준다(던지지 않는다).
 * 읽은 값은 parsePlan 으로 다시 검사한다.
 */
import { parsePlan } from '@/lib/naejip/floorplan/format';
import type { FloorPlan, PlanImage } from '@/lib/naejip/floorplan/model';

const DB_NAME = 'naejip-floorplan';
const STORE = 'plans';
const KEY = 'current';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') { reject(new Error('no-indexeddb')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('open-failed'));
    req.onblocked = () => reject(new Error('blocked'));
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = run(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error('tx-failed'));
      tx.onabort = () => reject(tx.error ?? new Error('tx-aborted'));
    });
  } finally {
    db.close();
  }
}

export type LoadResult =
  | { kind: 'empty' }
  | { kind: 'loaded'; plan: FloorPlan }
  | { kind: 'broken'; error: string }
  | { kind: 'unavailable' };

export async function loadPlan(): Promise<LoadResult> {
  try {
    const raw = await withStore<unknown>('readonly', (s) => s.get(KEY));
    if (raw === undefined || raw === null) return { kind: 'empty' };
    const r = parsePlan(raw);
    return r.ok ? { kind: 'loaded', plan: r.plan } : { kind: 'broken', error: r.error };
  } catch {
    return { kind: 'unavailable' };
  }
}

export async function savePlan(plan: FloorPlan): Promise<boolean> {
  try {
    await withStore('readwrite', (s) => s.put(plan, KEY));
    return true;
  } catch {
    return false;
  }
}

export async function clearPlan(): Promise<boolean> {
  try {
    await withStore('readwrite', (s) => s.delete(KEY));
    return true;
  } catch {
    return false;
  }
}

/** 이 정도면 평면도 글자·치수선을 읽을 수 있고 저장 공간도 넉넉하다 */
const MAX_SIDE = 2400;
export const ACCEPT_IMAGE = 'image/png,image/jpeg,image/webp';
const MAX_FILE_BYTES = 25 * 1024 * 1024;

/**
 * 올린 평면도 파일 → 긴 변 2,400px 이하로 줄인 data URL.
 * 캔버스로 다시 그리므로 사진의 위치 정보(EXIF) 같은 원본 부가 정보는 남지 않는다.
 */
export async function readPlanImage(file: File): Promise<{ ok: true; image: PlanImage } | { ok: false; error: string }> {
  if (!ACCEPT_IMAGE.split(',').includes(file.type)) return { ok: false, error: 'PNG·JPEG·WebP 이미지만 올릴 수 있습니다. PDF 평면도는 화면을 캡처해 이미지로 올려 주세요.' };
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: '25MB 보다 작은 이미지로 올려 주세요.' };

  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode'));
      el.src = url;
    });
    const ratio = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * ratio));
    const height = Math.max(1, Math.round(img.naturalHeight * ratio));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { ok: false, error: '이 브라우저에서는 이미지를 처리할 수 없습니다.' };
    ctx.drawImage(img, 0, 0, width, height);
    // 평면도는 선 그림이라 PNG 가 깔끔하지만 크다 → WebP(지원 안 하면 JPEG)로 줄인다
    let dataUrl = canvas.toDataURL('image/webp', 0.92);
    if (!dataUrl.startsWith('data:image/webp')) dataUrl = canvas.toDataURL('image/jpeg', 0.9);
    return { ok: true, image: { dataUrl, width, height } };
  } catch {
    return { ok: false, error: '이미지를 읽지 못했습니다. 다른 파일로 올려 주세요.' };
  } finally {
    URL.revokeObjectURL(url);
  }
}
