'use client';

import { useEffect, useRef, useState } from 'react';

// 관리자 대시보드 차트 — 의존성 없는 SVG. 다크 표면(slate-900) 전용.
// 규칙(dataviz): 단일 시리즈 = 한 색(#3987e5, 다크 표면 검증 통과), 막대 ≤24px·끝 4px 라운드·2px 간격,
// 선 2px, 격자 1px 실선, 호버 툴팁 기본, 표로 보기 제공, 텍스트는 데이터 색을 입지 않는다.

export const VIZ = {
  series: '#3987e5',
  seriesHover: '#6da7ec',
  track: '#1e293b', // 미터 트랙 — 표면에서 한 단계(채움과 확실히 구분되게, 0%가 가득 찬 것처럼 보이지 않도록)
  grid: '#1e293b', // slate-800 — 표면에서 한 단계
  axis: '#64748b', // slate-500 축 라벨
  textPrimary: '#f8fafc',
  textSecondary: '#94a3b8',
  surface: '#0f172a',
} as const;

export interface Point {
  day: string;
  value: number;
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** 축 눈금 — 0부터 보기 좋은 최대값까지 4칸 */
function niceMax(v: number): number {
  if (v <= 0) return 4;
  const exp = Math.pow(10, Math.floor(Math.log10(v)));
  const f = v / exp;
  const nf = f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10;
  return nf * exp;
}

function shortDay(day: string) {
  const [, m, d] = day.split('-');
  return `${Number(m)}.${Number(d)}`;
}

interface SeriesChartProps {
  data: Point[];
  format: (n: number) => string;
  /** 표·툴팁의 값 이름 */
  valueLabel: string;
  height?: number;
}

const PAD = { top: 12, right: 8, bottom: 22, left: 44 };

function Tooltip({ x, y, width, day, value }: { x: number; y: number; width: number; day: string; value: string }) {
  const left = Math.min(Math.max(x - 60, 0), Math.max(width - 120, 0));
  return (
    <div
      className="pointer-events-none absolute z-10 w-[120px] rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 shadow-lg"
      style={{ left, top: Math.max(y - 58, 0) }}
      role="status"
    >
      <p className="text-sm font-semibold" style={{ color: VIZ.textPrimary }}>{value}</p>
      <p className="text-[11px]" style={{ color: VIZ.textSecondary }}>{day}</p>
    </div>
  );
}

function YGrid({ max, width, innerH, format }: { max: number; width: number; innerH: number; format: (n: number) => string }) {
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  return (
    <g>
      {ticks.map((t) => {
        const y = PAD.top + innerH - innerH * t;
        return (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y} y2={y} stroke={VIZ.grid} strokeWidth={1} />
            <text x={PAD.left - 6} y={y + 3} textAnchor="end" fontSize={10} fill={VIZ.axis} style={{ fontVariantNumeric: 'tabular-nums' }}>
              {format(max * t)}
            </text>
          </g>
        );
      })}
    </g>
  );
}

function XLabels({ data, xOf, innerH }: { data: Point[]; xOf: (i: number) => number; innerH: number }) {
  // 라벨은 최대 7개만 — 겹치지 않게 간격을 둔다
  const step = Math.max(1, Math.ceil(data.length / 7));
  return (
    <g>
      {data.map((d, i) =>
        i % step === 0 || i === data.length - 1 ? (
          <text key={d.day} x={xOf(i)} y={PAD.top + innerH + 15} textAnchor="middle" fontSize={10} fill={VIZ.axis}>
            {shortDay(d.day)}
          </text>
        ) : null,
      )}
    </g>
  );
}

function TableView({ data, format, valueLabel }: { data: Point[]; format: (n: number) => string; valueLabel: string }) {
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-xs text-slate-500 hover:text-slate-300">표로 보기</summary>
      <div className="mt-2 max-h-48 overflow-y-auto rounded-lg border border-slate-800">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-slate-900 text-slate-500">
            <tr><th className="px-3 py-1.5 text-left font-medium">날짜</th><th className="px-3 py-1.5 text-right font-medium">{valueLabel}</th></tr>
          </thead>
          <tbody>
            {data.map((d) => (
              <tr key={d.day} className="border-t border-slate-800 text-slate-300">
                <td className="px-3 py-1">{d.day}</td>
                <td className="px-3 py-1 text-right" style={{ fontVariantNumeric: 'tabular-nums' }}>{format(d.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** 일별 막대 — 매출·다운로드 */
export function ColumnChart({ data, format, valueLabel, height = 180 }: SeriesChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = height - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const band = data.length ? innerW / data.length : 0;
  const barW = Math.max(Math.min(24, band - 2), 1); // 2px 간격 확보, 24px 상한
  const xOf = (i: number) => PAD.left + band * i + band / 2;

  return (
    <div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`${valueLabel} 일별 막대 차트`}>
            {data.every((d) => d.value === 0) && (
              <text x={PAD.left + innerW / 2} y={PAD.top + innerH / 2} textAnchor="middle" fontSize={12} fill={VIZ.textSecondary}>
                기간 내 데이터 없음
              </text>
            )}
            {max > 0 && data.some((d) => d.value > 0) && <YGrid max={max} width={width} innerH={innerH} format={format} />}
            {data.map((d, i) => {
              const h = max ? (d.value / max) * innerH : 0;
              const x = xOf(i) - barW / 2;
              const y = PAD.top + innerH - h;
              const r = Math.min(4, barW / 2, h);
              // 위쪽 모서리만 둥글게, 기준선 쪽은 직각
              const path = h > 0
                ? `M${x},${y + h} V${y + r} Q${x},${y} ${x + r},${y} H${x + barW - r} Q${x + barW},${y} ${x + barW},${y + r} V${y + h} Z`
                : '';
              return (
                <g key={d.day}>
                  {path && <path d={path} fill={hover === i ? VIZ.seriesHover : VIZ.series} />}
                  {/* 히트 영역은 막대보다 넓게 — 밴드 전체 높이 */}
                  <rect
                    x={PAD.left + band * i}
                    y={PAD.top}
                    width={band}
                    height={innerH}
                    fill="transparent"
                    tabIndex={0}
                    aria-label={`${d.day} ${format(d.value)}`}
                    onMouseEnter={() => setHover(i)}
                    onFocus={() => setHover(i)}
                    onBlur={() => setHover(null)}
                  />
                </g>
              );
            })}
            <line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke={VIZ.axis} strokeWidth={1} />
            <XLabels data={data} xOf={xOf} innerH={innerH} />
          </svg>
        )}
        {hover !== null && data[hover] && (
          <Tooltip x={xOf(hover)} y={PAD.top + innerH - (max ? (data[hover].value / max) * innerH : 0)} width={width} day={data[hover].day} value={format(data[hover].value)} />
        )}
      </div>
      <TableView data={data} format={format} valueLabel={valueLabel} />
    </div>
  );
}

/** 일별 선 — 순방문자. 크로스헤어가 가장 가까운 날짜에 붙는다 */
export function LineChart({ data, format, valueLabel, height = 180 }: SeriesChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const innerW = Math.max(width - PAD.left - PAD.right, 0);
  const innerH = height - PAD.top - PAD.bottom;
  const max = niceMax(Math.max(...data.map((d) => d.value), 0));
  const xOf = (i: number) => PAD.left + (data.length > 1 ? (innerW * i) / (data.length - 1) : innerW / 2);
  const yOf = (v: number) => PAD.top + innerH - (max ? (v / max) * innerH : 0);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${xOf(i)},${yOf(d.value)}`).join(' ');
  const area = data.length ? `${line} L${xOf(data.length - 1)},${PAD.top + innerH} L${xOf(0)},${PAD.top + innerH} Z` : '';

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const rel = e.clientX - box.left;
    const i = data.length > 1 ? Math.round((rel / box.width) * (data.length - 1)) : 0;
    setHover(Math.min(Math.max(i, 0), data.length - 1));
  }

  const last = data.length - 1;
  return (
    <div>
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`${valueLabel} 일별 추이`}>
            <YGrid max={max} width={width} innerH={innerH} format={format} />
            <path d={area} fill={VIZ.series} fillOpacity={0.1} />
            <path d={line} fill="none" stroke={VIZ.series} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
            {hover !== null && (
              <line x1={xOf(hover)} x2={xOf(hover)} y1={PAD.top} y2={PAD.top + innerH} stroke={VIZ.axis} strokeWidth={1} />
            )}
            {/* 끝점 + 호버점: 8px 이상, 표면색 2px 링 */}
            {last >= 0 && <circle cx={xOf(last)} cy={yOf(data[last].value)} r={4} fill={VIZ.series} stroke={VIZ.surface} strokeWidth={2} />}
            {hover !== null && <circle cx={xOf(hover)} cy={yOf(data[hover].value)} r={5} fill={VIZ.series} stroke={VIZ.surface} strokeWidth={2} />}
            <line x1={PAD.left} x2={width - PAD.right} y1={PAD.top + innerH} y2={PAD.top + innerH} stroke={VIZ.axis} strokeWidth={1} />
            <XLabels data={data} xOf={xOf} innerH={innerH} />
            <rect x={PAD.left} y={PAD.top} width={innerW} height={innerH} fill="transparent" onPointerMove={onMove} onPointerDown={onMove} />
          </svg>
        )}
        {hover !== null && data[hover] && (
          <Tooltip x={xOf(hover)} y={yOf(data[hover].value)} width={width} day={data[hover].day} value={format(data[hover].value)} />
        )}
      </div>
      <TableView data={data} format={format} valueLabel={valueLabel} />
    </div>
  );
}

/** 가로 막대 — 파이프라인·퍼널. 라벨은 왼쪽, 값은 막대 끝(텍스트 색) */
export function HBarList({ rows, format = (n) => n.toLocaleString('ko-KR') }: { rows: { label: string; value: number; sub?: string }[]; format?: (n: number) => string }) {
  const max = Math.max(...rows.map((r) => r.value), 0);
  return (
    <ul className="space-y-2.5">
      {rows.map((r) => {
        const pct = max ? (r.value / max) * 100 : 0;
        return (
          <li key={r.label} className="grid grid-cols-[7.5rem_1fr] items-center gap-3 text-sm" title={`${r.label}: ${format(r.value)}`}>
            <span className="truncate text-slate-400">{r.label}</span>
            <span className="flex items-center gap-2">
              <span className="relative h-3.5 flex-1">
                {r.value > 0 && (
                  <span className="absolute inset-y-0 left-0 rounded-r" style={{ width: `max(${pct}%, 3px)`, background: VIZ.series }} />
                )}
              </span>
              <span className="w-16 shrink-0 text-right font-medium text-slate-100" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {format(r.value)}
              </span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** 목표 미터 — 채움은 시리즈 색, 트랙은 같은 램프의 어두운 단계 */
export function Meter({ value, goal }: { value: number; goal: number }) {
  const pct = goal ? Math.min((value / goal) * 100, 100) : 0;
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full" style={{ background: VIZ.track }} role="meter" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${pct}%`, background: VIZ.series }} />
    </div>
  );
}
