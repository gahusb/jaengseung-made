'use client';
/**
 * 2D 도면 편집기 (SVG) — 평면도 이미지 위에 축척 점 찍기 · 벽 그리기 · 끝점/가구 끌기 · 확대/이동.
 * 좌표는 도면 픽셀(lib/naejip/floorplan/model.ts). 화면 크기와 무관한 선·글자는 「화면 1px = u 도면 px」로 맞춘다.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent } from 'react';
import {
  clampPt, dist, formatLength, furnitureSizePx, isDegenerateWall, moveJoint, snapPoint, wallEndpoints, wallLengthMm,
} from '@/lib/naejip/floorplan/geometry';
import { newId, type FloorPlan, type Pt } from '@/lib/naejip/floorplan/model';

export type Tool = 'calibrate' | 'wall' | 'select';
export type Selection = { type: 'wall' | 'furniture'; id: string } | null;

interface ViewBox { x: number; y: number; w: number; h: number }

interface Props {
  plan: FloorPlan;
  scale: number | null;
  tool: Tool;
  selection: Selection;
  onSelect: (s: Selection) => void;
  /** record = 되돌리기 기록을 남긴다(끌기는 시작할 때 한 번만) */
  onChange: (next: FloorPlan, record: boolean) => void;
  calDraft: Pt[];
  onCalDraft: (pts: Pt[]) => void;
  newWallThicknessMm: number;
  showImage: boolean;
  showDims: boolean;
  /** 「그리기 끝내기」 버튼 — 값이 바뀌면 이어 그리던 벽을 끊는다 */
  chainResetKey: number;
  onDrawingChange?: (drawing: boolean) => void;
  /** 가구를 놓을 자리(지금 보이는 화면 가운데)를 부모가 읽는다 */
  viewCenterRef: MutableRefObject<Pt | null>;
  zoomCommand: { kind: 'in' | 'out' | 'fit'; n: number } | null;
}

type Gesture =
  | { type: 'pan'; startX: number; startY: number; vb: ViewBox; u: number }
  | { type: 'joint'; last: Pt; recorded: boolean }
  | { type: 'furniture'; id: string; dx: number; dy: number; recorded: boolean };

function fitBox(canvas: { width: number; height: number }): ViewBox {
  const m = Math.max(canvas.width, canvas.height) * 0.04;
  return { x: -m, y: -m, w: canvas.width + m * 2, h: canvas.height + m * 2 };
}

const MIN_ZOOM_W = 40;

export default function PlanEditor(props: Props) {
  const {
    plan, scale, tool, selection, onSelect, onChange, calDraft, onCalDraft, newWallThicknessMm,
    showImage, showDims, chainResetKey, onDrawingChange, viewCenterRef, zoomCommand,
  } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [vb, setVb] = useState<ViewBox>(() => fitBox(plan.canvas));
  const [size, setSize] = useState({ w: 800, h: 600 });
  const [drawFrom, setDrawFrom] = useState<Pt | null>(null);
  const [hover, setHover] = useState<{ pt: Pt; snapped: string | null } | null>(null);
  const gesture = useRef<Gesture | null>(null);
  /** 끌기 중에는 부모가 다시 그리기 전에 다음 움직임이 올 수 있어, 방금 보낸 도면을 여기 바로 적어 둔다 */
  const planRef = useRef(plan);
  useEffect(() => { planRef.current = plan; }, [plan]);
  const send = useCallback((next: FloorPlan, record: boolean) => {
    planRef.current = next;
    onChange(next, record);
  }, [onChange]);

  // 도면 크기가 바뀌면(새 평면도) 부모가 key 로 이 편집기를 새로 만든다 → 처음 화면 맞춤

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 화면 1px 이 도면 몇 px 인가 (preserveAspectRatio=meet → 더 큰 쪽)
  const u = Math.max(vb.w / size.w, vb.h / size.h);

  useEffect(() => {
    viewCenterRef.current = clampPt({ x: vb.x + vb.w / 2, y: vb.y + vb.h / 2 }, plan.canvas);
  }, [vb, plan.canvas, viewCenterRef]);

  // 도구를 바꾸거나 「끝내기」를 누르면 이어 그리던 벽을 끊는다 (렌더 중 상태 맞추기 — effect 를 쓰지 않는다)
  const resetSig = `${chainResetKey}:${tool}`;
  const [seenResetSig, setSeenResetSig] = useState(resetSig);
  if (seenResetSig !== resetSig) {
    setSeenResetSig(resetSig);
    setDrawFrom(null);
  }
  useEffect(() => { onDrawingChange?.(drawFrom !== null); }, [drawFrom, onDrawingChange]);

  const zoomAt = useCallback((center: Pt, factor: number) => {
    setVb((v) => {
      const maxW = Math.max(plan.canvas.width, plan.canvas.height) * 4;
      const w = Math.min(Math.max(v.w * factor, MIN_ZOOM_W), maxW);
      const f = w / v.w;
      return { x: center.x - (center.x - v.x) * f, y: center.y - (center.y - v.y) * f, w, h: v.h * f };
    });
  }, [plan.canvas.width, plan.canvas.height]);

  useEffect(() => {
    if (!zoomCommand) return;
    if (zoomCommand.kind === 'fit') { setVb(fitBox(planRef.current.canvas)); return; }
    setVb((v) => {
      const c = { x: v.x + v.w / 2, y: v.y + v.h / 2 };
      const factor = zoomCommand.kind === 'in' ? 1 / 1.3 : 1.3;
      const w = Math.max(v.w * factor, MIN_ZOOM_W);
      const f = w / v.w;
      return { x: c.x - (c.x - v.x) * f, y: c.y - (c.y - v.y) * f, w, h: v.h * f };
    });
  }, [zoomCommand]);

  const toPlan = useCallback((clientX: number, clientY: number): Pt => {
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!svg || !ctm) return { x: 0, y: 0 };
    const p = new DOMPoint(clientX, clientY).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  }, []);

  // 휠 확대 — passive 가 아니어야 페이지 스크롤을 막을 수 있다
  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(toPlan(e.clientX, e.clientY), e.deltaY > 0 ? 1.15 : 1 / 1.15);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt, toPlan]);

  // Esc — 이어 그리던 벽 끊기 · 축척 점 지우기
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setDrawFrom(null);
      if (tool === 'calibrate') onCalDraft([]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [tool, onCalDraft]);

  const endpoints = useMemo(() => wallEndpoints(plan.walls), [plan.walls]);
  const snapTol = 10 * u;

  const snapForWall = useCallback((raw: Pt, shift: boolean) => {
    return snapPoint(clampPt(raw, plan.canvas), { from: drawFrom, endpoints, tolerance: snapTol, axis: !shift });
  }, [plan.canvas, drawFrom, endpoints, snapTol]);

  function startPan(e: ReactPointerEvent) {
    gesture.current = { type: 'pan', startX: e.clientX, startY: e.clientY, vb, u };
  }

  function onPointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.button === 2) return;
    try { svgRef.current?.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 포인터 — 잡지 않아도 동작한다 */ }
    if (e.button === 1) { startPan(e); return; }
    const p = toPlan(e.clientX, e.clientY);
    const hit = (e.target as Element).closest('[data-kind]');
    const kind = hit?.getAttribute('data-kind');
    const hitId = hit?.getAttribute('data-id') ?? '';

    if (tool === 'calibrate') {
      const pt = clampPt(p, plan.canvas);
      onCalDraft(calDraft.length >= 2 ? [pt] : [...calDraft, pt]);
      return;
    }

    if (tool === 'wall') {
      const { pt } = snapForWall(p, e.shiftKey);
      if (!drawFrom) { setDrawFrom(pt); return; }
      if (isDegenerateWall(drawFrom, pt, scale)) { setDrawFrom(null); return; } // 같은 점 다시 누르기 = 끝
      send({
        ...plan,
        walls: [...plan.walls, { id: newId(), a: drawFrom, b: pt, thicknessMm: newWallThicknessMm }],
      }, true);
      setDrawFrom(pt);
      return;
    }

    // select
    if (kind === 'joint') {
      const [x, y] = hitId.split(',').map(Number);
      gesture.current = { type: 'joint', last: { x, y }, recorded: false };
      return;
    }
    if (kind === 'furniture') {
      const f = plan.furniture.find((it) => it.id === hitId);
      if (!f) return;
      onSelect({ type: 'furniture', id: f.id });
      gesture.current = { type: 'furniture', id: f.id, dx: f.x - p.x, dy: f.y - p.y, recorded: false };
      return;
    }
    if (kind === 'wall') {
      onSelect({ type: 'wall', id: hitId });
      return;
    }
    onSelect(null);
    startPan(e);
  }

  function onPointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const g = gesture.current;
    if (g?.type === 'pan') {
      setVb({ ...g.vb, x: g.vb.x - (e.clientX - g.startX) * g.u, y: g.vb.y - (e.clientY - g.startY) * g.u });
      return;
    }
    const p = toPlan(e.clientX, e.clientY);
    if (g?.type === 'joint') {
      const others = endpoints.filter((q) => dist(q, g.last) > 0.5);
      const { pt } = snapPoint(clampPt(p, plan.canvas), { endpoints: others, tolerance: snapTol });
      if (pt.x === g.last.x && pt.y === g.last.y) return;
      send({ ...planRef.current, walls: moveJoint(planRef.current.walls, g.last, pt) }, !g.recorded);
      gesture.current = { ...g, last: pt, recorded: true };
      return;
    }
    if (g?.type === 'furniture') {
      const to = clampPt({ x: p.x + g.dx, y: p.y + g.dy }, plan.canvas);
      send({
        ...planRef.current,
        furniture: planRef.current.furniture.map((f) => (f.id === g.id ? { ...f, x: to.x, y: to.y } : f)),
      }, !g.recorded);
      gesture.current = { ...g, recorded: true };
      return;
    }
    if (tool === 'wall') setHover(snapForWall(p, e.shiftKey));
    else if (tool === 'calibrate') setHover({ pt: clampPt(p, plan.canvas), snapped: null });
  }

  function onPointerUp(e: ReactPointerEvent<SVGSVGElement>) {
    gesture.current = null;
    if (svgRef.current?.hasPointerCapture(e.pointerId)) svgRef.current.releasePointerCapture(e.pointerId);
  }

  const cursor = tool === 'select' ? 'cursor-default' : 'cursor-crosshair';
  const gridStep = scale ? 1000 / scale : null; // 1m 칸
  const fontPx = 12 * u;

  const preview = tool === 'wall' && drawFrom && hover ? { a: drawFrom, b: hover.pt } : null;
  const calLine = tool === 'calibrate'
    ? (calDraft.length === 2 ? { a: calDraft[0], b: calDraft[1] } : calDraft.length === 1 && hover ? { a: calDraft[0], b: hover.pt } : null)
    : null;

  return (
    <svg
      ref={svgRef}
      role="application"
      aria-label="도면 편집 영역"
      className={`block h-full w-full touch-none select-none bg-paper-2 ${cursor}`}
      viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onPointerLeave={() => setHover(null)}
      onContextMenu={(e) => e.preventDefault()}
    >
      <defs>
        {gridStep && (
          <pattern id="fp-grid" width={gridStep} height={gridStep} patternUnits="userSpaceOnUse">
            <path d={`M ${gridStep} 0 L 0 0 0 ${gridStep}`} fill="none" className="stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          </pattern>
        )}
      </defs>

      <rect x={0} y={0} width={plan.canvas.width} height={plan.canvas.height} className="fill-surface stroke-line" strokeWidth={1} vectorEffect="non-scaling-stroke" />
      {plan.image && showImage && (
        <image href={plan.image.dataUrl} x={0} y={0} width={plan.canvas.width} height={plan.canvas.height} opacity={0.85} preserveAspectRatio="none" />
      )}
      {!plan.image && gridStep && <rect x={0} y={0} width={plan.canvas.width} height={plan.canvas.height} fill="url(#fp-grid)" pointerEvents="none" />}

      {/* 가구 — 벽 아래에 깐다(벽 클릭이 가려지지 않게) */}
      {scale && plan.furniture.map((f) => {
        const { w, h } = furnitureSizePx(f, scale);
        const selected = selection?.type === 'furniture' && selection.id === f.id;
        return (
          <g key={f.id} transform={`translate(${f.x} ${f.y}) rotate(${f.rotationDeg})`} data-kind="furniture" data-id={f.id} className={tool === 'select' ? 'cursor-move' : ''}>
            <rect
              x={-w / 2} y={-h / 2} width={w} height={h}
              className={selected ? 'fill-paper stroke-focus' : 'fill-paper stroke-ink-2'}
              strokeWidth={selected ? 2.5 : 1.5} vectorEffect="non-scaling-stroke"
            />
            {/* 앞쪽 표시(깊이 방향 아래 변) — 돌린 방향을 알아보게 */}
            <line x1={-w / 2} y1={h / 2} x2={w / 2} y2={h / 2} className="stroke-ink-2" strokeWidth={3} vectorEffect="non-scaling-stroke" />
            <text
              x={0} y={0} textAnchor="middle" dominantBaseline="central" fontSize={fontPx}
              transform={`rotate(${-f.rotationDeg})`} className="fill-ink" pointerEvents="none"
            >
              {f.label}
            </text>
          </g>
        );
      })}

      {/* 벽 */}
      {plan.walls.map((w) => {
        const selected = selection?.type === 'wall' && selection.id === w.id;
        const thick = scale ? w.thicknessMm / scale : 4 * u;
        return (
          <g key={w.id}>
            <line x1={w.a.x} y1={w.a.y} x2={w.b.x} y2={w.b.y} className={selected ? 'stroke-focus' : 'stroke-navy'} strokeWidth={thick} strokeLinecap="square" />
            {/* 얇은 벽도 누르기 쉽게 넓은 투명 선 */}
            <line
              x1={w.a.x} y1={w.a.y} x2={w.b.x} y2={w.b.y} stroke="transparent" strokeWidth={Math.max(thick, 14 * u)}
              data-kind="wall" data-id={w.id} className={tool === 'select' ? 'cursor-pointer' : ''}
              pointerEvents={tool === 'select' ? 'stroke' : 'none'}
            />
          </g>
        );
      })}

      {/* 치수 */}
      {scale && showDims && plan.walls.map((w) => (
        <DimLabel key={`d-${w.id}`} a={w.a} b={w.b} text={formatLength(wallLengthMm(w, scale))} fontPx={fontPx} u={u} />
      ))}

      {/* 끝점 손잡이 */}
      {tool === 'select' && endpoints.map((p) => (
        <circle
          key={`j-${p.x},${p.y}`} cx={p.x} cy={p.y} r={6 * u} data-kind="joint" data-id={`${p.x},${p.y}`}
          className="fill-surface stroke-navy cursor-grab" strokeWidth={1.5} vectorEffect="non-scaling-stroke"
        />
      ))}

      {/* 그리는 중인 벽 */}
      {preview && (
        <>
          <line
            x1={preview.a.x} y1={preview.a.y} x2={preview.b.x} y2={preview.b.y}
            className="stroke-focus" strokeWidth={scale ? newWallThicknessMm / scale : 4 * u} strokeOpacity={0.45} strokeLinecap="square"
          />
          {scale && <DimLabel a={preview.a} b={preview.b} text={formatLength(dist(preview.a, preview.b) * scale)} fontPx={fontPx * 1.1} u={u} strong />}
        </>
      )}
      {tool === 'wall' && hover && (
        <circle cx={hover.pt.x} cy={hover.pt.y} r={(hover.snapped === 'endpoint' ? 7 : 4) * u}
          className={hover.snapped === 'endpoint' ? 'fill-focus' : 'fill-navy'} pointerEvents="none" />
      )}
      {tool === 'wall' && drawFrom && <circle cx={drawFrom.x} cy={drawFrom.y} r={5 * u} className="fill-focus" pointerEvents="none" />}

      {/* 축척 점 */}
      {calLine && (
        <line x1={calLine.a.x} y1={calLine.a.y} x2={calLine.b.x} y2={calLine.b.y} className="stroke-focus"
          strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" pointerEvents="none" />
      )}
      {tool === 'calibrate' && calDraft.map((p, i) => (
        <g key={`c-${i}`} pointerEvents="none">
          <circle cx={p.x} cy={p.y} r={6 * u} className="fill-surface stroke-focus" strokeWidth={2} vectorEffect="non-scaling-stroke" />
          <text x={p.x + 9 * u} y={p.y - 9 * u} fontSize={fontPx} className="fill-focus">{i === 0 ? '시작' : '끝'}</text>
        </g>
      ))}
    </svg>
  );
}

function DimLabel({ a, b, text, fontPx, u, strong = false }: { a: Pt; b: Pt; text: string; fontPx: number; u: number; strong?: boolean }) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  // 벽 옆으로 살짝 띄운다(벽 선과 겹치지 않게)
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const nx = -(b.y - a.y) / len;
  const ny = (b.x - a.x) / len;
  const off = 14 * u;
  return (
    <text
      x={mx + nx * off} y={my + ny * off} textAnchor="middle" dominantBaseline="central" fontSize={fontPx}
      className={`${strong ? 'fill-focus' : 'fill-ink-2'} stroke-paper tabular-nums`} strokeWidth={3 * u} paintOrder="stroke"
      pointerEvents="none"
    >
      {text}
    </text>
  );
}
